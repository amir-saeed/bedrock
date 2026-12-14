# Intelligent Document Analysis System

Analyze contracts, technical documentation and customer feedback using Amazon Bedrock. Submit text through a REST API, queue a job for later retrieval, or watch the response arrive in a browser.

## Project files

| Assignment component | Implementation |
| --- | --- |
| Synchronous API | `app.py` (`api`) and the REST request schema in `template.json` |
| Queued analysis | `app.py` (producer), `queue_consumer.py`, `document_processor.py` and the SQS, S3 and SNS resources in `template.json` |
| Streaming | `websocket_handler.py` and the browser client in `web/` |
| Resilience and tracing | `bedrock_client.py`, the circuit table and tracing settings in `template.json` |
| Model routing and metrics | `domain.py`, `document_classifier.py`, `document_processor.py`, and the Step Functions definition in `workflow.asl.json` |

SAM uses the Makefile to package the runtime Python modules for each Lambda function.

## Deploy

Use AWS SAM CLI, Python 3.13 and an AWS CLI profile with permission to deploy the stack and create its IAM roles. The defaults use Amazon Nova Lite and Pro US inference profiles. Choose a supported source region with access to both profiles, or override `FastModel` and `DeepModel` with Converse and ConverseStream capable models available in your region.

```sh
cd Intelligent-document-analysis-system
sam build --template-file template.json
sam deploy --guided --region us-east-1 --stack-name document-analysis --capabilities CAPABILITY_IAM
```

The example exposes unauthenticated REST and WebSocket endpoints. Anyone who has their URLs can submit work billed to the deploying account. The frontend runs locally. Get the endpoint URLs, bucket name and notification topic from the stack outputs.

```sh
aws cloudformation describe-stacks --stack-name document-analysis --region us-east-1 \
  --query 'Stacks[0].Outputs' --output table
```

## Analyze a document

Set `REST_URL` to the RestUrl output, including the live stage. The optional type is legal, technical, feedback or general. Omitting it invokes the lightweight classifier. Metadata is an optional JSON object, limited to 4096 JSON-encoded characters.

```sh
curl -sS "$REST_URL/analyze" -H 'Content-Type: application/json' \
  -d '{"document":"The contractor must submit an invoice within thirty days of delivery.","type":"legal","metadata":{"document_id":"contract-12"}}'
```

A successful synchronous request returns the analysis, job ID, type, complexity, selected tier, actual model and analysis duration. Inputs over 10,000 characters automatically enter the queue. Use `POST /jobs` with the same body to queue any supported input, including requests that may exceed the REST gateway integration timeout. Both routes accept up to 90,000 UTF-8 bytes of document text.

## Retrieve a queued analysis

A 202 response includes a job ID and result key. The producer stores the original request in S3 and sends its ID to SQS. The consumer runs an Express Step Functions workflow. Its classifier combines document type and length to choose a tier. The processor writes the analysis to S3, and SNS publishes the job ID and result URI. Subscribe to the Notifications output topic before submitting work to receive completion events.

```sh
aws sns subscribe --region us-east-1 --topic-arn "$TOPIC_ARN" --protocol email \
  --notification-endpoint "$EMAIL"
# Confirm the subscription using the link in the email.
aws s3 cp "s3://$RESULTS_BUCKET/results/$JOB_ID.json" -
```

The result object becomes available after processing. SQS retries failed records and sends persistent failures to the dead-letter queue after four receives. Retries reuse the same job ID and result key. Delivery is at least once, so SNS subscribers should deduplicate by job ID.

## Stream in a browser

```sh
python3 -m http.server 8000 --bind 127.0.0.1 --directory web
```

Open http://127.0.0.1:8000, paste the WebSocketUrl output and submit a document. The demo limits each serialized request to 32,000 bytes. API Gateway registers the connection in DynamoDB and queues the request. The worker streams Bedrock text deltas back to the connection and sends a completion or error message.

## Routing and operations

Legal and high-complexity documents use the deep model. Medium-complexity technical documents also use it. Other documents use the fast model. Complexity thresholds are 1,000 and 5,000 characters. DynamoDB metrics record the chosen route, actual model, document size and analysis latency per job.

Bedrock calls use the SDK's standard exponential backoff with jitter. DynamoDB tracks model failures and pauses calls to a model for 60 seconds after five failed invocations. A failed primary invocation can use the other model. An interrupted stream ends with an error once output has started. Inspect Lambda logs in CloudWatch, traces for the REST API, Lambda functions and workflow in X-Ray, and the dead-letter queue for exhausted jobs.

## Verify locally

```sh
python3 -m venv .venv
. .venv/bin/activate
pip install -r requirements-dev.txt
python -m unittest -v test_service
cfn-lint -r us-east-1 -t template.json
```

Tests use mocked AWS services. Lambda uses its included AWS SDK. To remove a deployed stack, save any results you need, empty the stack's S3 bucket, then run `sam delete --stack-name document-analysis --region us-east-1`.
