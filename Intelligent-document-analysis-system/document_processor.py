import time

from aws_resources import fetch, store, table
from bedrock_client import generate
from domain import GUIDANCE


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


def processor(event, context):
    job = event["job"]
    route = {**event["route"], "tier": event["tier"]}
    result = analyze(fetch(f"inputs/{job}.json"), route, job)
    store(f"results/{job}.json", result)
    return {"job": job}
