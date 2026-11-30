"""SageMaker container HTTP contract."""
import os
from threading import Lock

from flask import Flask, jsonify, request

app = Flask(__name__)
app.config["MAX_CONTENT_LENGTH"] = 32768
model = None
inference_lock = Lock()


def load_model():
    from model_utils import DEFAULT_MODEL, OptimizedModel

    global model
    model = OptimizedModel(os.getenv("MODEL_ID", DEFAULT_MODEL))


@app.route("/ping", methods=["GET", "POST"])
def ping():
    return "", 200 if model is not None else 503


@app.post("/invocations")
def invoke():
    if not request.is_json:
        return jsonify(error="Expected application/json."), 415
    payload = request.get_json(silent=True)
    if not isinstance(payload, dict):
        return jsonify(error="Expected a JSON object."), 400
    prompt = payload.get("prompt")
    tokens = payload.get("max_tokens", 512)
    if (not isinstance(prompt, str) or not prompt.strip() or len(prompt) > 4000
            or type(tokens) is not int or not 1 <= tokens <= 1024):
        return jsonify(error="Provide a prompt of 1 to 4,000 characters and 1 to 1,024 tokens."), 400
    if model is None or not inference_lock.acquire(blocking=False):
        return jsonify(error="The model is unavailable or busy."), 503
    try:
        answer = model.generate_response(prompt.strip(), tokens)
        if not answer:
            return jsonify(error="The model returned an empty response."), 502
        return jsonify(response=answer)
    except Exception as error:
        app.logger.error("Generation failed. exception_type=%s", type(error).__name__)
        return jsonify(error="Generation failed."), 500
    finally:
        inference_lock.release()
