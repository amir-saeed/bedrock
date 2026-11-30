# Customer support AI assistant

A three-tier support API for a cloud computing company, based on the [assignment](../_incoming/ai%20agent.md). The router scores the query before calling a model. Each request uses one backend.

| Complexity | Route | AWS backend |
| --- | --- | --- |
| Under 3 | Simple | On-demand Bedrock, default Nova Micro |
| 3 to under 7 | Advanced | Bedrock Provisioned Throughput, using the configured ARN |
| 7 to 10 | Custom | SageMaker real-time endpoint with an 8-bit chat model |

The score considers length, technical terms, question count, and request patterns such as comparisons and troubleshooting. Successful replies include the answer, model identifier, tier, complexity score, and inference latency. An unconfigured tier returns HTTP 503.

## Run locally

Run from this folder with Python 3.10 or later. Demo mode uses canned support responses and exercises the same request handling and routing as Lambda.

```sh
python3 app.py
curl -s http://127.0.0.1:8000/query -H 'Content-Type: application/json' \
  -d '{"query":"How do I reset my password?"}'
curl -s http://127.0.0.1:8000/query -H 'Content-Type: application/json' \
  -d '{"query":"Compare database deployment and network security best practices."}'
curl -s http://127.0.0.1:8000/query -H 'Content-Type: application/json' \
  -d '{"query":"How do I troubleshoot network performance and optimize database infrastructure? Compare authentication and authorization approaches. What are the best practices?"}'
```

Use `/dev/query` to force the simple tier and `/provisioned/query` to force the advanced tier locally. To use real inference from the local server, install `requirements.txt`, configure AWS credentials, set `AWS_DEFAULT_REGION` and the model settings `MODEL_ID`, `PROVISIONED_MODEL_ARN`, and `SAGEMAKER_ENDPOINT` as applicable, then run `python3 app.py --aws`.

## Privacy

Use synthetic support requests only. Local demo mode uses fixed replies, omits the submitted query from responses, and disables HTTP access logs. It requires no credentials and sends no requests to AWS. AWS mode forwards queries to the selected inference service and can return generated text. Use synthetic inputs there as well, including when testing a deployed endpoint.

## Deploy the on-demand API and router

Install the AWS CLI and AWS SAM CLI and select a Region that supports your models. The template creates authenticated REST API endpoints and roles scoped to the configured models. Set up access for callers with `execute-api:Invoke` on the required routes. Nova Micro uses the Bedrock Converse API. [AWS IAM authorization for SAM](https://docs.aws.amazon.com/serverless-application-model/latest/developerguide/serverless-controlling-access-to-apis-permissions.html) · [Nova Converse API](https://docs.aws.amazon.com/nova/latest/userguide/using-converse-api.html)

```sh
export AWS_REGION=us-east-1
sam build --template-file model-cascade-template.yaml
sam deploy --guided --stack-name customer-support-ai --region "$AWS_REGION"
```

The stack outputs `OnDemandQueryUrl` for `POST /dev/query` and `CascadeQueryUrl` for `POST /prod/query`. Use a SigV4-signed request. For example, with AWS credentials already exported in the current shell and `QUERY_URL` set to a stack output:

```sh
curl --aws-sigv4 "aws:amz:$AWS_REGION:execute-api" \
  --user "$AWS_ACCESS_KEY_ID:$AWS_SECRET_ACCESS_KEY" \
  -H "x-amz-security-token: ${AWS_SESSION_TOKEN:-}" \
  -H 'Content-Type: application/json' \
  -d '{"query":"How do I reset my password?"}' "$QUERY_URL"
```

## Configure advanced inference

Use an existing Bedrock Provisioned Throughput deployment, or create one if your account has quota. The example uses Nova Pro in `us-east-1`. Check pricing and available commitment terms before creating it. Use the returned `provisionedModelArn` once its status is `InService`. [Supported models and purchase IDs](https://docs.aws.amazon.com/bedrock/latest/userguide/prov-thru-supported.html)

```sh
aws bedrock create-provisioned-model-throughput --region "$AWS_REGION" \
  --model-id amazon.nova-pro-v1:0:24k \
  --provisioned-model-name customer-support-advanced --model-units 1
```

Set `ProvisionedModelArn` on the stack. This also creates the dedicated provisioned Lambda, whose name is in `ProvisionedFunctionName`. To test it directly, use that value as `PROVISIONED_FUNCTION`.

```sh
aws lambda invoke --region "$AWS_REGION" --function-name "$PROVISIONED_FUNCTION" \
  --cli-binary-format raw-in-base64-out --payload '{"query":"Compare storage options."}' response.json
cat response.json
```

Publish the dashboard with `python3 deploy_dashboard.py --region "$AWS_REGION" --metric-model-id "$METRIC_MODEL_ID" --input-tpm "$INPUT_TPM" --output-tpm "$OUTPUT_TPM"`. Set the metric model ID to the `ModelId` value emitted in CloudWatch for the provisioned deployment and the input and output TPM to its total purchased capacities. The dashboard shows invocation count, p95 latency, errors and throttles, and five-minute average token-capacity utilization. [Bedrock runtime metrics](https://docs.aws.amazon.com/bedrock/latest/userguide/monitoring-runtime-metrics.html)

## Deploy the SageMaker container

Install the AWS SDK with `python3 -m pip install -r requirements.txt`. Create a private ECR repository named `customer-support-llm` and set `ECR_REGISTRY` to its registry hostname. The SageMaker execution role needs ECR pull and CloudWatch Logs permissions. The deployer needs permission to pass that role. The endpoint needs outbound access to download model weights from Hugging Face on startup. The default GPU instance is `ml.g5.2xlarge`. [SageMaker custom inference containers](https://docs.aws.amazon.com/sagemaker/latest/dg/your-algorithms-inference-code.html) · [Qwen model card](https://huggingface.co/Qwen/Qwen2.5-7B-Instruct)

```sh
aws ecr get-login-password --region "$AWS_REGION" | \
  docker login --username AWS --password-stdin "$ECR_REGISTRY"
IMAGE_URI="$ECR_REGISTRY/customer-support-llm:v1"
docker buildx build --platform linux/amd64 --provenance=false --sbom=false \
  --tag "$IMAGE_URI" --push .
python3 deploy_to_sagemaker.py --region "$AWS_REGION" deploy \
  --image-uri "$IMAGE_URI" --role-arn "$SAGEMAKER_ROLE_ARN"
python3 deploy_to_sagemaker.py --region "$AWS_REGION" test
```

Update the SAM stack with both backends and rerun the three sample queries against `CascadeQueryUrl`. The synchronous router uses a 22-second socket read timeout to fit the REST API request window. The custom container loads its model before declaring itself healthy and bounds generation time.

```sh
sam deploy --stack-name customer-support-ai --region "$AWS_REGION" \
  --parameter-overrides "ProvisionedModelArn=$PROVISIONED_MODEL_ARN" \
  SageMakerEndpoint=customer-support-llm
```

## Clean up AWS resources

Use `sam delete --stack-name customer-support-ai --region "$AWS_REGION"` for the API and Lambdas and `python3 deploy_to_sagemaker.py --region "$AWS_REGION" delete` for the endpoint, configuration, and model. Delete the dashboard and ECR image separately. Remove Provisioned Throughput according to your purchase terms. SageMaker real-time instances and provisioned model units can incur charges while idle.
