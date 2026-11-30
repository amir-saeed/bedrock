"""Publish the CloudWatch dashboard for an existing provisioned model."""
import argparse
import json
from pathlib import Path


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--region", default="us-east-1")
    parser.add_argument("--name", default="BedrockProvisionedThroughputMonitoring")
    parser.add_argument("--metric-model-id", required=True)
    parser.add_argument("--input-tpm", type=int, required=True)
    parser.add_argument("--output-tpm", type=int, required=True)
    args = parser.parse_args()
    if min(args.input_tpm, args.output_tpm) <= 0:
        parser.error("Token capacities must be positive.")
    template = Path(__file__).with_name("dashboard.json").read_text()
    body = (template.replace('"__MODEL_ID__"', json.dumps(args.metric_model_id))
            .replace("__REGION__", args.region)
            .replace("__INPUT_TPM__", str(args.input_tpm))
            .replace("__OUTPUT_TPM__", str(args.output_tpm)))
    import boto3

    result = boto3.client("cloudwatch", region_name=args.region).put_dashboard(
        DashboardName=args.name, DashboardBody=body
    )
    for message in result.get("DashboardValidationMessages", []):
        print(message["Message"])


if __name__ == "__main__":
    main()
