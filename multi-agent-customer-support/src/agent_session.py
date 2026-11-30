"""Invoke a Bedrock Agent across multiple turns in the same session."""

import codecs
import os
import uuid


def create_agent_session():
    # InvokeAgent creates its conversation when this ID is first used.
    return str(uuid.uuid4())


def invoke_agent_with_memory(session_id, user_input, *, memory_id=None, end_session=False):
    import boto3
    from botocore.config import Config

    client = boto3.client("bedrock-agent-runtime", config=Config(
        connect_timeout=2, read_timeout=8, retries={"total_max_attempts": 1}
    ))
    request = {
        "agentId": os.environ["AGENT_ID"],
        "agentAliasId": os.environ["AGENT_ALIAS_ID"],
        "sessionId": session_id,
        "inputText": user_input,
        "endSession": end_session,
    }
    if memory_id:
        request["memoryId"] = memory_id
    stream = client.invoke_agent(**request)["completion"]
    decoder = codecs.getincrementaldecoder("utf-8")()
    try:
        chunks = [decoder.decode(event["chunk"]["bytes"]) for event in stream if "chunk" in event]
        return "".join(chunks) + decoder.decode(b"", final=True)
    finally:
        stream.close()
