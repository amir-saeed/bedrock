"""Request validation, routing, and the three inference backends."""
import base64
import binascii
from functools import lru_cache
import json
import logging
import os
import re
from time import perf_counter

SYSTEM = (
    "You provide support for a cloud computing company. Give accurate guidance. "
    "Never request or repeat personal information or secrets, claim to have made changes, or invent documentation URLs."
)
TERMS = (
    "configuration", "architecture", "infrastructure", "deployment", "security", "performance",
    "optimization", "troubleshoot", "database", "network", "authentication", "authorization",
)
TECHNICAL = re.compile(r"\b(" + "|".join(TERMS) + r")\w*\b", re.IGNORECASE)
PATTERNS = tuple(re.compile(pattern, re.IGNORECASE) for pattern in (
    r"\bcompare\b.+\band\b", r"\bdifference between\b", r"\bsteps? to\b",
    r"\bhow (can|do) I\b", r"\bbest practices?\b", r"\boptimize\b", r"\btroubleshoot\w*\b",
))
DEFAULT_MODEL = "amazon.nova-micro-v1:0"


def analyze_query_complexity(query):
    words = len(query.split())
    length_score = 3 if words > 50 else int(words > 20)
    technical_score = len({match.group(1).lower() for match in TECHNICAL.finditer(query)}) * 0.5
    return min(10, 1 + length_score + technical_score + query.count("?") * 0.5
               + sum(bool(pattern.search(query)) for pattern in PATTERNS))


@lru_cache
def aws_client(service):
    import boto3
    from botocore.config import Config

    return boto3.client(service, config=Config(
        connect_timeout=3, read_timeout=22, retries={"total_max_attempts": 1}
    ))


def model_target(tier):
    if tier == "simple":
        return os.getenv("MODEL_ID", DEFAULT_MODEL)
    if tier == "advanced":
        return os.getenv("PROVISIONED_MODEL_ARN")
    return os.getenv("SAGEMAKER_ENDPOINT")


def aws_inference(tier, query):
    target = model_target(tier)
    if not target:
        raise BackendUnavailable("The selected inference tier is not configured.")
    if tier == "custom":
        result = aws_client("sagemaker-runtime").invoke_endpoint(
            EndpointName=target, ContentType="application/json", Accept="application/json",
            Body=json.dumps({"prompt": query, "max_tokens": 1024}).encode(),
        )
        with result["Body"] as body:
            return target, json.load(body)["response"]

    simple = tier == "simple"
    guidance = ("Give a concise answer." if simple else
                "Give detailed, prioritized troubleshooting steps and explain trade-offs.")
    result = aws_client("bedrock-runtime").converse(
        modelId=target, system=[{"text": SYSTEM + " " + guidance}],
        messages=[{"role": "user", "content": [{"text": query}]}],
        inferenceConfig={"maxTokens": 300 if simple else 800,
                         "temperature": 0.4 if simple else 0.3},
    )
    return target, "".join(item.get("text", "") for item in result["output"]["message"]["content"])


class BackendUnavailable(Exception):
    pass


def query_from_event(event):
    if not isinstance(event, dict):
        raise ValueError("Provide a JSON object with a query.")
    if "body" in event:
        body = event["body"]
        if event.get("isBase64Encoded"):
            body = base64.b64decode(body, validate=True)
        event = json.loads(body)
    query = event.get("query") if isinstance(event, dict) else None
    if not isinstance(query, str) or not query.strip() or len(query) > 4000:
        raise ValueError("Provide a query containing 1 to 4,000 characters.")
    return query.strip()


def response(status, data):
    return {"statusCode": status, "headers": {"Content-Type": "application/json"},
            "body": json.dumps(data)}


def handle(event, *, force_tier=None, inference=aws_inference):
    try:
        query = query_from_event(event)
    except (ValueError, TypeError, binascii.Error):
        return response(400, {"error": "Provide a JSON object with a query of 1 to 4,000 characters."})
    score = analyze_query_complexity(query)
    tier = force_tier or ("simple" if score < 3 else "advanced" if score < 7 else "custom")
    started = perf_counter()
    try:
        model, answer = inference(tier, query)
        if not isinstance(answer, str) or not answer.strip():
            raise BackendUnavailable("The model returned an empty response.")
    except BackendUnavailable as error:
        return response(503, {"error": str(error), "tier": tier})
    except Exception as error:
        logging.error("Inference failed. tier=%s exception_type=%s", tier, type(error).__name__)
        return response(502, {"error": "The inference service could not answer the request.", "tier": tier})
    return response(200, {"response": answer, "model_used": model, "tier": tier,
                          "latency_seconds": round(perf_counter() - started, 6),
                          "complexity_score": score})
