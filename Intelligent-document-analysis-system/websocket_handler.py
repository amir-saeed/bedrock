import json
import time
import uuid

import boto3

from aws_resources import enqueue, env, log, table
from document_classifier import classify
from document_processor import analyze
from domain import document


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
