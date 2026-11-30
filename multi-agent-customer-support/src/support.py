"""Customer support workflow handlers shared by Lambda and the local runner."""

import json
import os
import re
import time
from urllib.request import urlopen

from agent_session import invoke_agent_with_memory
from services import model, structured, table

SENSITIVE = re.compile(
    r"bill|charged?|payment|refund|cancel|password|credential|fraud|account|"
    r"personal data|credit|balance|bank|invoice|social security|address change", re.I
)
TECHNICAL = re.compile(r"internet|wi-?fi|slow|router|modem|disconnect|outage|connection|reboot", re.I)
ESCALATION = re.compile(r"escalat|supervisor|human|manager|representative", re.I)
REVIEW_WAIT = "Your request needs a support specialist. A review is pending."
REVIEW_EXPIRED = "Your request needs a support specialist. Please contact support to continue."
MAX_HISTORY = 8


def ask_model(data, task, prompt):
    return None if os.getenv("SUPPORT_LOCAL") == "1" else model(task, prompt)


def parse_request(data, context):
    request = data.get("userRequest")
    if not isinstance(request, str) or not request.strip() or len(request) > 2000:
        raise ValueError("userRequest must contain 1 to 2,000 characters")
    history = data.get("conversationHistory", [])
    if (not isinstance(history, list) or len(history) > MAX_HISTORY
            or any(not isinstance(turn, dict) or turn.get("role") not in {"user", "assistant"}
                   or not isinstance(turn.get("text"), str) or len(turn["text"]) > 4000
                   for turn in history)):
        raise ValueError("Invalid conversation history")
    metadata = {key: data[key] for key in ("requestId", "sessionId", "memoryId") if key in data}
    return {**metadata, "userRequest": request.strip(), "conversationHistory": [
        {"role": turn["role"], "text": turn["text"]} for turn in history
    ], "actionResults": {}, "attempts": 0}


def determine_action(data, context):
    request = data["userRequest"]
    if ESCALATION.search(request):
        action = "escalate"
    elif SENSITIVE.search(request):
        action = "billing"
    elif TECHNICAL.search(request):
        action = "troubleshoot"
    else:
        history = data["conversationHistory"]
        inferred = ask_model(data, "classification", "Return exactly one label for the latest "
                             "support request: troubleshoot, billing, escalate, general. "
                             + json.dumps({"request": request, "history": history}))
        action = (inferred or "").strip().lower()
        if action not in {"troubleshoot", "billing", "escalate", "general"}:
            prior = next((turn["text"] for turn in reversed(history)
                          if turn["role"] == "user"), "")
            action = ("billing" if SENSITIVE.search(prior) else
                      "troubleshoot" if TECHNICAL.search(prior) else "general")
    if data["attempts"]:
        action = "escalate"
    return {**data, "actionType": action}


def action_result(data, result):
    return {**data, "attempts": data["attempts"] + 1,
            "actionResults": {**data["actionResults"], data["actionType"]: result}}


def troubleshooting(data, context):
    result = {
        "steps": "Restart your modem and router, wait for the lights to stabilize, "
                 "then test on another device or over Ethernet.",
        "outageStatus": "No outage feed configured.",
    }
    if any(TECHNICAL.search(turn["text"]) for turn in data["conversationHistory"]
           if turn["role"] == "user"):
        result["steps"] = (
            "If restarting did not help, test a device connected directly by Ethernet. "
            "Does the connection slow down on Ethernet, or only on Wi-Fi?"
        )
    endpoint = os.getenv("OUTAGE_STATUS_URL")
    if endpoint and os.getenv("SUPPORT_LOCAL") != "1":
        try:
            with urlopen(endpoint, timeout=3) as response:
                value = json.loads(response.read(8193))
            status = value.get("status") if isinstance(value, dict) else None
            result["outageStatus"] = status if status in (
                "operational", "degraded", "outage"
            ) else "Unknown"
        except (OSError, ValueError):
            result["outageStatus"] = "Unavailable"
    if os.getenv("SUPPORT_LOCAL") != "1" and data.get("sessionId") and os.getenv("AGENT_ID"):
        from botocore.exceptions import BotoCoreError, ClientError

        try:
            result["agentAdvice"] = invoke_agent_with_memory(
                data["sessionId"], data["userRequest"], memory_id=data.get("memoryId")
            )[:4000]
        except (BotoCoreError, ClientError):
            pass
    return action_result(data, result)


def billing(data, context):
    return action_result(data, {"status": "reviewRequired",
                                "message": "A billing specialist must review your request."})


def escalate(data, context):
    return action_result(data, {"status": "reviewRequired",
                                "message": "A support specialist must review your request."})


def reason(data, context):
    decision = {}
    if data["actionType"] == "troubleshoot":
        decision = structured(ask_model(data, "general",
            'Return JSON with "summary" (brief decision summary) and "escalate" (boolean). '
            "Escalate only when another automated troubleshooting answer is inappropriate. "
            + json.dumps({key: data[key] for key in (
                "userRequest", "actionResults", "conversationHistory"
            )})))
    return {**data, "reasoning": str(decision.get("summary", ""))[:500],
            "needMoreActions": data["attempts"] < 2 and decision.get("escalate") is True}


def generate_response(data, context):
    results = data["actionResults"]
    if {"billing", "escalate"} & results.keys():
        return {**data, "draft": REVIEW_WAIT}
    default = results.get("troubleshoot", {}).get(
        "steps", "Could you tell me which service is affected and what you have already tried?"
    )
    task = "qa" if "troubleshoot" in results else "generation"
    draft = ask_model(data, task, "Write a concise customer reply. Use only available facts. "
                      + json.dumps({key: data[key] for key in (
                          "userRequest", "actionResults", "conversationHistory"
                      )}))
    return {**data, "draft": (draft or default)[:4000], "usedModel": bool(draft)}


def evaluate_confidence(data, context):
    results = data["actionResults"]
    sensitive = bool({"billing", "escalate"} & results.keys()) or any(
        SENSITIVE.search(text) for text in (data["userRequest"], data["draft"])
    )
    confidence = 0
    if not sensitive:
        if not data.get("usedModel"):
            confidence = 1
        else:
            assessment = structured(ask_model(data, "classification",
                'Return JSON with a "confidence" number between 0 and 1 and '
                '"sensitive" boolean. Flag any account action, private data, or unsafe advice. '
                + json.dumps({"request": data["userRequest"], "draft": data["draft"]})))
            sensitive = assessment.get("sensitive") is not False
            score = assessment.get("confidence")
            if type(score) in (int, float) and 0 <= score <= 1:
                confidence = score
    return {**data, "confidence": confidence, "sensitivity": "HIGH" if sensitive else "LOW"}


def create_human_task(data, context):
    task_id = data["requestId"]
    now = int(time.time())
    task = {"taskId": task_id, "reviewStatus": "PENDING", "request": data["userRequest"],
            "draft": data["draft"], "deadline": now + 86400, "purgeAt": now + 7 * 86400}
    if os.getenv("SUPPORT_LOCAL") == "1":
        print(f"Review required for {task_id}. Press Enter to hold the response.")
        print(f"Request: {task['request']}\nDraft: {task['draft']}")
        feedback = input("Reviewed customer response: ").strip()
        return {**data, "reviewStatus": "COMPLETED" if feedback else "EXPIRED",
                "reviewResponse": feedback[:4000], "waitTime": 0}

    from botocore.exceptions import ClientError

    try:
        table("REVIEW_TABLE").put_item(Item=task, ConditionExpression="attribute_not_exists(taskId)")
    except ClientError as error:
        if error.response["Error"]["Code"] != "ConditionalCheckFailedException":
            raise
    return {**data, "waitTime": 30}


def check_human_review(data, context):
    if os.getenv("SUPPORT_LOCAL") == "1":
        return data
    task = table("REVIEW_TABLE").get_item(
        Key={"taskId": data["requestId"]}, ConsistentRead=True
    ).get("Item")
    if task is None:
        return {**data, "reviewStatus": "EXPIRED", "reviewResponse": ""}
    status = task["reviewStatus"]
    if status == "PENDING" and time.time() >= task["deadline"]:
        status = "EXPIRED"
    return {**data, "reviewStatus": status, "reviewResponse": task.get("response", "")}


def process_human_feedback(data, context):
    response = data.get("reviewResponse")
    return {**data, "draft": response if data["reviewStatus"] == "COMPLETED" and response
            else REVIEW_EXPIRED}


def deliver_response(data, context):
    history = [*data["conversationHistory"], {"role": "user", "text": data["userRequest"]},
               {"role": "assistant", "text": data["draft"]}][-MAX_HISTORY:]
    return {"requestId": data["requestId"], "response": data["draft"],
            "reviewStatus": data.get("reviewStatus", "NOT_REQUIRED"), "conversationHistory": history}


def use_initial_response(data, context):
    if not isinstance(data.get("draft"), str) or not data["draft"]:
        raise ValueError("The human review workflow requires a draft from the ReAct workflow")
    return data
