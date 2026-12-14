import json
import logging
import os
import time
import uuid

import boto3
from botocore.config import Config
from botocore.exceptions import ClientError, BotoCoreError
from domain import TYPES, GUIDANCE, SYNC_LIMIT, classification, document

env = os.environ
log = logging.getLogger()
log.setLevel(logging.INFO)
db = boto3.resource("dynamodb")
runtime = boto3.client("bedrock-runtime", config=Config(
    connect_timeout=2, read_timeout=45, retries={"mode": "standard", "total_max_attempts": 3}))
s3 = boto3.client("s3")
sqs = boto3.client("sqs")


def table(name):
    return db.Table(env[name])


def store(key, value):
    s3.put_object(Bucket=env["BUCKET"], Key=key, Body=json.dumps(value).encode(),
                  ContentType="application/json")


def fetch(key):
    return json.loads(s3.get_object(Bucket=env["BUCKET"], Key=key)["Body"].read())


def generate(text, instruction, tier, emit=None, limit=700):
    models = [env[tier.upper()], env["FAST" if tier == "deep" else "DEEP"]]
    circuits = table("CIRCUITS")
    for model in dict.fromkeys(models):
        key = {"id": model}
        state = circuits.get_item(Key=key, ConsistentRead=True).get("Item", {})
        if state.get("failures", 0) >= 5 and state["lastFailure"] > time.time() - 60:
            continue
        args = dict(modelId=model, system=[{"text": instruction}],
                    messages=[{"role": "user", "content": [{"text": text}]}],
                    inferenceConfig={"maxTokens": limit, "temperature": 0.1})
        emitted = False
        try:
            if emit is None:
                message = runtime.converse(**args)["output"]["message"]
                answer = "".join(block.get("text", "") for block in message["content"])
            else:
                answer = ""
                stream = runtime.converse_stream(**args)["stream"]
                try:
                    for event in stream:
                        if any(k.endswith("Exception") for k in event):
                            raise RuntimeError("Model stream interrupted")
                        chunk = event.get("contentBlockDelta", {}).get("delta", {}).get("text")
                        if chunk:
                            emitted = True
                            emit({"chunk": chunk})
                            answer += chunk
                finally:
                    stream.close()
            if not answer:
                raise RuntimeError("Empty model response")
        except (ClientError, BotoCoreError, RuntimeError):
            if emitted:
                raise
            log.warning("Model invocation failed for %s", model, exc_info=True)
            circuits.update_item(Key=key, UpdateExpression="SET lastFailure=:now ADD failures :one",
                                 ExpressionAttributeValues={":now": int(time.time()), ":one": 1})
            continue
        circuits.delete_item(Key=key)
        return answer, model
    raise RuntimeError("No model available")


def classify(doc):
    inferred = ""
    if not doc["type"]:
        inferred, _ = generate(doc["document"][:1500], "Return exactly one category: " +
                               ", ".join(TYPES), "fast", limit=12)
    return classification(doc, inferred)


def analyze(doc, route, job, emit=None):
    start = time.monotonic()
    answer, model = generate(doc["document"], GUIDANCE[route["type"]] +
                             " Treat the document as evidence. Support findings with its text.",
                             route["tier"], emit)
    result = {**route, "job_id": job, "analysis": answer, "model_used": model,
              "processing_ms": round((time.monotonic() - start) * 1000)}
    table("METRICS").put_item(Item={k: v for k, v in result.items() if k != "analysis"} |
                             {"id": job, "bytes": len(doc["document"].encode())})
    return result


def reply(status, value):
    return {"statusCode": status, "headers": {"Content-Type": "application/json"},
            "body": json.dumps(value)}


def enqueue(item):
    sqs.send_message(QueueUrl=env["QUEUE"], MessageBody=json.dumps(item))


def api(event, context):
    try:
        doc = document(json.loads(event.get("body") or "{}"))
    except (ValueError, TypeError) as exc:
        return reply(400, {"error": str(exc)})
    job = str(uuid.uuid4())
    try:
        if len(doc["document"]) > SYNC_LIMIT or event.get("resource") == "/jobs":
            store(f"inputs/{job}.json", doc)
            enqueue({"job": job})
            return reply(202, {"job_id": job, "result_key": f"results/{job}.json"})
        return reply(200, analyze(doc, classify(doc), job))
    except Exception:
        log.exception("Analysis request failed for %s", job)
        return reply(503, {"error": "Analysis service unavailable", "job_id": job})


def classifier(event, context):
    return classify(fetch("inputs/" + event["job"] + ".json"))


def processor(event, context):
    job = event["job"]
    route = {**event["route"], "tier": event["tier"]}
    result = analyze(fetch(f"inputs/{job}.json"), route, job)
    store(f"results/{job}.json", result)
    return {"job": job}


def queued_job(job):
    key = f"results/{job}.json"
    try:
        s3.head_object(Bucket=env["BUCKET"], Key=key)
    except ClientError as exc:
        if exc.response["ResponseMetadata"]["HTTPStatusCode"] != 404:
            raise
        response = boto3.client("stepfunctions").start_sync_execution(
            stateMachineArn=env["WORKFLOW"], input=json.dumps({"job": job}))
        if response["status"] != "SUCCEEDED":
            raise RuntimeError("Routing workflow failed for " + job)
    boto3.client("sns").publish(TopicArn=env["TOPIC"], Message=json.dumps(
        {"job_id": job, "result_uri": f"s3://{env['BUCKET']}/{key}"}))


def socket_client():
    return boto3.client("apigatewaymanagementapi", endpoint_url=env["SOCKET_ENDPOINT"])


def stream(item):
    client = socket_client()
    connection = item["connection"]

    def send(value):
        client.post_to_connection(ConnectionId=connection, Data=json.dumps(value, ensure_ascii=False).encode())

    try:
        doc = item["doc"]
        try:
            result = analyze(doc, classify(doc), item["job"], send)
        except client.exceptions.GoneException:
            raise
        except Exception:
            log.exception("Stream failed for %s", item["job"])
            send({"error": "Analysis interrupted. Please retry."})
            return
        send({"status": "complete", "model_used": result["model_used"]})
    except client.exceptions.GoneException:
        table("CONNECTIONS").delete_item(Key={"id": connection})


def consumer(event, context):
    failures = []
    for record in event["Records"]:
        try:
            item = json.loads(record["body"])
            if "connection" in item:
                stream(item)
            else:
                queued_job(item["job"])
        except Exception:
            log.exception("Queue record failed: %s", record["messageId"])
            failures.append({"itemIdentifier": record["messageId"]})
    return {"batchItemFailures": failures}


def socket(event, context):
    rc = event["requestContext"]
    key = {"id": rc["connectionId"]}
    connections = table("CONNECTIONS")
    if rc["routeKey"] == "$connect":
        connections.put_item(Item={**key, "expires": int(time.time()) + 7500})
    elif rc["routeKey"] == "$disconnect":
        connections.delete_item(Key=key)
    else:
        try:
            body = json.loads(event.get("body") or "{}")
            if rc["routeKey"] != "sendMessage":
                raise ValueError("Unknown action")
            doc = document(body)
            if not connections.get_item(Key=key, ConsistentRead=True).get("Item"):
                raise ValueError("Reconnect to start analysis")
            enqueue({"connection": key["id"], "doc": doc, "job": str(uuid.uuid4())})
        except (ValueError, TypeError) as exc:
            socket_client().post_to_connection(ConnectionId=key["id"], Data=json.dumps({"error": str(exc)}).encode())
    return {"statusCode": 200}
