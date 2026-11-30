"""Run the customer support workflow locally or against an AWS SAM stack."""

import argparse
import importlib
import json
import os
from pathlib import Path
import sys
import time
from uuid import uuid4

ROOT = Path(__file__).resolve().parent
sys.path.insert(0, str(ROOT / "src"))

from agent_session import create_agent_session


def local_workflow(filename, data):
    definition = json.loads((ROOT / "workflows" / filename).read_text())
    resources = json.loads((ROOT / "template.json").read_text())["Resources"]
    name = definition["StartAt"]
    for _ in range(30):
        state = definition["States"][name]
        if state["Type"] == "Choice":
            name = state["Default"]
            for rule in state["Choices"]:
                value = data[rule["Variable"][2:]]
                if (value == rule.get("StringEquals")
                        or value is rule.get("BooleanEquals")
                        or ("NumericGreaterThan" in rule and value > rule["NumericGreaterThan"])):
                    name = rule["Next"]
                    break
            continue
        if state["Type"] == "Task":
            function = state["Parameters"]["FunctionName"][2:-4]
            module, handler = resources[function]["Properties"]["Handler"].split(".")
            data = getattr(importlib.import_module(module), handler)(data, None)
        if state.get("End"):
            return data
        name = state["Next"]
    raise RuntimeError("Local workflow exceeded 30 transitions")


def stack_outputs(stack, region):
    import boto3

    session = boto3.Session(region_name=region)
    response = session.client("cloudformation").describe_stacks(StackName=stack)
    return session, {entry["OutputKey"]: entry["OutputValue"]
                     for entry in response["Stacks"][0]["Outputs"]}


def cloud_workflow(client, arn, data):
    execution = client.start_execution(
        stateMachineArn=arn, name=data["requestId"], input=json.dumps(data)
    )["executionArn"]
    print(f"Execution ARN: {execution}", flush=True)
    while True:
        result = client.describe_execution(executionArn=execution, includedData="ALL_DATA")
        if result["status"] == "SUCCEEDED":
            return json.loads(result["output"])
        if result["status"] != "RUNNING":
            raise RuntimeError(f"Workflow ended with {result['status']}: {execution}")
        time.sleep(3)


def chat(args, session=None, outputs=None):
    if session:
        client = session.client("stepfunctions")
    else:
        os.environ["SUPPORT_LOCAL"] = "1"

    history = []
    session_id = create_agent_session()
    requests = [args.message] if args.message else None
    while requests is None or requests:
        request = requests.pop() if requests is not None else input("You: ").strip()
        if request.lower() in {"/quit", "/exit"}:
            break
        if not request:
            continue
        if len(request) > 2000:
            print("Please enter at most 2,000 characters.")
            continue
        data = {"requestId": str(uuid4()), "sessionId": session_id,
                "conversationHistory": history, "userRequest": request}
        if args.memory_id:
            data["memoryId"] = args.memory_id
        if session:
            print(f"Request ID: {data['requestId']}", flush=True)
            draft = cloud_workflow(client, outputs["ReactWorkflowArn"], data)
            result = cloud_workflow(client, outputs["HumanReviewWorkflowArn"], draft)
        else:
            draft = local_workflow("react.asl.json", data)
            result = local_workflow("human-review.asl.json", draft)
        print(f"Support: {result['response']}")
        history = result["conversationHistory"]


def review_task(args, session, outputs):
    from botocore.exceptions import ClientError

    reviews = session.resource("dynamodb").Table(outputs["ReviewTableName"])
    key = {"taskId": args.task_id}
    task = reviews.get_item(Key=key, ConsistentRead=True).get("Item")
    if not task:
        raise RuntimeError("Review task is not available. Retry after the review workflow starts.")
    print(f"Status: {task['reviewStatus']}\nRequest: {task['request']}\nDraft: {task['draft']}")
    if args.response is None:
        return
    response = args.response.strip()
    if not 1 <= len(response) <= 4000:
        raise ValueError("A reviewed response must contain 1 to 4,000 characters.")
    try:
        reviews.update_item(
            Key=key, UpdateExpression="SET reviewStatus = :completed, #response = :response",
            ConditionExpression="reviewStatus = :pending AND deadline > :now",
            ExpressionAttributeNames={"#response": "response"},
            ExpressionAttributeValues={":completed": "COMPLETED", ":pending": "PENDING",
                                       ":response": response, ":now": int(time.time())},
        )
    except ClientError as error:
        if error.response["Error"]["Code"] == "ConditionalCheckFailedException":
            raise RuntimeError("The review was already completed or expired.") from error
        raise
    print("Review submitted.")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--stack", help="SAM stack name for AWS mode")
    parser.add_argument("--region", help="AWS region for the deployed stack")
    commands = parser.add_subparsers(dest="command", required=True)
    chat_parser = commands.add_parser("chat")
    chat_parser.add_argument("message", nargs="?", help="One message instead of an interactive chat")
    chat_parser.add_argument("--memory-id", help="Stable Bedrock memory ID for a single customer")
    review_parser = commands.add_parser("review")
    review_parser.add_argument("task_id")
    review_parser.add_argument("--response", help="Approved response to deliver to the customer")
    args = parser.parse_args()
    if args.stack:
        session, outputs = stack_outputs(args.stack, args.region)
        if args.command == "review":
            review_task(args, session, outputs)
        else:
            chat(args, session, outputs)
    elif args.command == "chat":
        chat(args)
    else:
        parser.error("review requires --stack")


if __name__ == "__main__":
    try:
        main()
    except (EOFError, KeyboardInterrupt):
        print()
    except (ValueError, RuntimeError) as error:
        sys.exit(str(error))
