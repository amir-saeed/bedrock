import json
import os
import unittest
from unittest.mock import MagicMock, patch

os.environ.update(AWS_DEFAULT_REGION="us-east-1", AWS_ACCESS_KEY_ID="test",
                  AWS_SECRET_ACCESS_KEY="test", FAST="lite", DEEP="pro", QUEUE="queue",
                  BUCKET="bucket", CIRCUITS="circuits", METRICS="metrics")
import app
import bedrock_client
import queue_consumer
from domain import classification, document


class AnalysisTests(unittest.TestCase):
    def test_validation_and_routing(self):
        for value in [[], {"document": "short"}, {"document": "x"*12, "metadata": []},
                      {"document": "🌿"*23000}, {"document": "x"*12, "type": "other"}]:
            with self.assertRaises(ValueError):
                document(value)
        for kind, size, tier in [("feedback", 200, "fast"), ("legal", 100, "deep"),
                                 ("technical", 2000, "deep"), ("general", 6000, "deep")]:
            doc = document({"document": "a"*size})
            self.assertEqual(classification(doc, kind)["tier"], tier)

    @patch("bedrock_client.table")
    @patch("bedrock_client.runtime")
    @patch("document_processor.table")
    def test_sync_fallback(self, metrics, runtime, table):
        table.return_value.get_item.return_value = {}
        runtime.converse.side_effect = [RuntimeError("unavailable"), {
            "output": {"message": {"content": [{"text": "Reviewed"}]}}}]
        response = app.api({"body": json.dumps({"document": "A legal agreement", "type": "legal"})}, None)
        self.assertEqual(response["statusCode"], 200)
        self.assertEqual(json.loads(response["body"])["model_used"], "lite")
        self.assertEqual([c.kwargs["modelId"] for c in runtime.converse.call_args_list], ["pro", "lite"])

    @patch("app.enqueue")
    @patch("app.store")
    def test_large_submission(self, store, enqueue):
        response = app.api({"body": json.dumps({"document": "a"*10001})}, None)
        job = json.loads(response["body"])["job_id"]
        self.assertEqual(response["statusCode"], 202)
        self.assertEqual(store.call_args.args[0], f"inputs/{job}.json")
        enqueue.assert_called_once_with({"job": job})

    @patch("queue_consumer.boto3.client")
    @patch("queue_consumer.s3")
    def test_async_workflow_and_redelivery(self, storage, client):
        from botocore.exceptions import ClientError
        missing = ClientError({"Error": {"Code": "404"},
                               "ResponseMetadata": {"HTTPStatusCode": 404}}, "HeadObject")
        storage.head_object.side_effect = [missing, {}]
        workflow, topic = MagicMock(), MagicMock()
        workflow.start_sync_execution.return_value = {"status": "SUCCEEDED"}
        client.side_effect = {"stepfunctions": workflow, "sns": topic}.__getitem__
        with patch.dict(os.environ, WORKFLOW="workflow", TOPIC="topic"):
            queue_consumer.queued_job("abc")
            queue_consumer.queued_job("abc")
        workflow.start_sync_execution.assert_called_once_with(
            stateMachineArn="workflow", input=json.dumps({"job": "abc"}))
        self.assertEqual(topic.publish.call_count, 2)
        self.assertEqual(json.loads(topic.publish.call_args.kwargs["Message"]),
                         {"job_id": "abc", "result_uri": "s3://bucket/results/abc.json"})

    @patch("queue_consumer.queued_job", side_effect=[RuntimeError("busy"), None])
    def test_partial_batch_retry(self, process):
        records = [{"body": json.dumps({"job": n}), "messageId": n} for n in ["a", "b"]]
        self.assertEqual(queue_consumer.consumer({"Records": records}, None),
                         {"batchItemFailures": [{"itemIdentifier": "a"}]})

    @patch("bedrock_client.table")
    @patch("bedrock_client.runtime")
    def test_stream_chunks(self, runtime, table):
        table.return_value.get_item.return_value = {}
        events = MagicMock()
        events.__iter__.return_value = iter([
            {"contentBlockDelta": {"delta": {"text": chunk}}} for chunk in ["one", " two"]])
        runtime.converse_stream.return_value = {"stream": events}
        chunks = []
        answer, model = bedrock_client.generate("document", "summarize", "fast", chunks.append)
        self.assertEqual((answer, model), ("one two", "lite"))
        self.assertEqual(chunks, [{"chunk": "one"}, {"chunk": " two"}])
        events.close.assert_called_once()

    @patch("bedrock_client.table")
    @patch("bedrock_client.runtime")
    def test_open_circuit_skips_primary(self, runtime, table):
        table.return_value.get_item.side_effect = [
            {"Item": {"failures": 5, "lastFailure": int(bedrock_client.time.time())}}, {}]
        runtime.converse.return_value = {"output": {"message": {"content": [{"text": "ok"}]}}}
        self.assertEqual(bedrock_client.generate("input", "instructions", "deep"), ("ok", "lite"))
        self.assertEqual(runtime.converse.call_count, 1)


if __name__ == "__main__":
    unittest.main()
