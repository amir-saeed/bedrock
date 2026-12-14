import time

import boto3
from botocore.config import Config
from botocore.exceptions import BotoCoreError, ClientError

from aws_resources import env, log, table

runtime = boto3.client("bedrock-runtime", config=Config(
    connect_timeout=2, read_timeout=45, retries={"mode": "standard", "total_max_attempts": 3}))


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
