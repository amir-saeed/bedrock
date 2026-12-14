import json

TYPES = ("general", "legal", "technical", "feedback")
SYNC_LIMIT = 10_000
MAX_BYTES = 90_000


def document(body):
    if not isinstance(body, dict):
        raise ValueError("Expected a JSON object")
    text = body.get("document")
    if not isinstance(text, str) or len(text.strip()) < 10:
        raise ValueError("Enter at least 10 characters of document text")
    if len(text.encode()) > MAX_BYTES:
        raise ValueError("Document exceeds 90,000 UTF-8 bytes")
    kind = body.get("type")
    metadata = body.get("metadata", {})
    if kind is not None and kind not in TYPES:
        raise ValueError("Unknown document type")
    if not isinstance(metadata, dict) or len(json.dumps(metadata)) > 4096:
        raise ValueError("Metadata must be an object of at most 4096 encoded characters")
    return {"document": text, "type": kind, "metadata": metadata}


def classification(doc, inferred):
    size = len(doc["document"])
    kind = doc["type"] or inferred.strip().lower()
    kind = kind if kind in TYPES else "general"
    complexity = "high" if size > 5000 else "medium" if size > 1000 else "low"
    return {"type": kind, "complexity": complexity,
            "tier": "deep" if kind == "legal" or complexity == "high" or
                    (kind == "technical" and complexity == "medium") else "fast"}


GUIDANCE = {
    "legal": "Identify parties, obligations, deadlines and ambiguous clauses.",
    "technical": "Explain architecture, prerequisites, dependencies and failure modes.",
    "feedback": "Summarize sentiment, recurring issues and actionable improvements.",
    "general": "Summarize the main points, evidence and action items.",
}
