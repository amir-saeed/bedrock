import json

import boto3
from botocore.exceptions import ClientError

from aws_resources import env, log, s3
from websocket_handler import stream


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
