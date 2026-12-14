import json
import logging
import os

import boto3

env = os.environ
log = logging.getLogger()
log.setLevel(logging.INFO)
db = boto3.resource("dynamodb")
s3 = boto3.client("s3")
sqs = boto3.client("sqs")


def table(name):
    return db.Table(env[name])


def store(key, value):
    s3.put_object(Bucket=env["BUCKET"], Key=key, Body=json.dumps(value).encode(),
                  ContentType="application/json")


def fetch(key):
    return json.loads(s3.get_object(Bucket=env["BUCKET"], Key=key)["Body"].read())


def enqueue(item):
    sqs.send_message(QueueUrl=env["QUEUE"], MessageBody=json.dumps(item))
