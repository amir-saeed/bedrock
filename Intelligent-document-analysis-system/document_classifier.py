from aws_resources import fetch
from bedrock_client import generate
from domain import TYPES, classification


def classify(doc):
    inferred = ""
    if not doc["type"]:
        inferred, _ = generate(doc["document"][:1500], "Return exactly one category: " +
                               ", ".join(TYPES), "fast", limit=12)
    return classification(doc, inferred)


def classifier(event, context):
    return classify(fetch("inputs/" + event["job"] + ".json"))
