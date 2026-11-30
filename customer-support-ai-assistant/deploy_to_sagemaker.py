"""Create, test, or delete the GPU model endpoint."""
import argparse
import json


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--region", default="us-east-1")
    parser.add_argument("--name", default="customer-support-llm")
    commands = parser.add_subparsers(dest="command", required=True)
    deploy = commands.add_parser("deploy")
    deploy.add_argument("--image-uri", required=True)
    deploy.add_argument("--role-arn", required=True)
    deploy.add_argument("--instance-type", default="ml.g5.2xlarge")
    deploy.add_argument("--model-id", default="Qwen/Qwen2.5-7B-Instruct")
    test = commands.add_parser("test")
    test.add_argument("--prompt", default="How do I investigate increased application latency?")
    commands.add_parser("delete")
    args = parser.parse_args()

    import boto3
    from botocore.config import Config
    from botocore.exceptions import ClientError

    session = boto3.Session(region_name=args.region)
    client = session.client("sagemaker")
    config_name = args.name + "-config"
    if args.command == "deploy":
        client.create_model(
            ModelName=args.name, ExecutionRoleArn=args.role_arn,
            PrimaryContainer={"Image": args.image_uri, "Environment": {"MODEL_ID": args.model_id}},
        )
        client.create_endpoint_config(EndpointConfigName=config_name, ProductionVariants=[{
            "VariantName": "AllTraffic", "ModelName": args.name,
            "InstanceType": args.instance_type, "InitialInstanceCount": 1,
            "ContainerStartupHealthCheckTimeoutInSeconds": 900,
        }])
        client.create_endpoint(EndpointName=args.name, EndpointConfigName=config_name)
        print(f"Waiting for {args.name} to enter service.", flush=True)
        client.get_waiter("endpoint_in_service").wait(
            EndpointName=args.name, WaiterConfig={"Delay": 30, "MaxAttempts": 60}
        )
        print(f"Endpoint ready: {args.name}")
    elif args.command == "test":
        runtime = session.client("sagemaker-runtime", config=Config(read_timeout=65))
        result = runtime.invoke_endpoint(
            EndpointName=args.name, ContentType="application/json",
            Body=json.dumps({"prompt": args.prompt, "max_tokens": 256}).encode(),
        )
        with result["Body"] as body:
            print(json.load(body)["response"])
    else:
        try:
            client.delete_endpoint(EndpointName=args.name)
        except ClientError as error:
            if not is_missing(error):
                raise
        else:
            client.get_waiter("endpoint_deleted").wait(EndpointName=args.name)
        for delete, key, name in (
            (client.delete_endpoint_config, "EndpointConfigName", config_name),
            (client.delete_model, "ModelName", args.name),
        ):
            try:
                delete(**{key: name})
            except ClientError as error:
                if not is_missing(error):
                    raise


def is_missing(error):
    details = error.response["Error"]
    return details["Code"] == "ValidationException" and any(
        phrase in details["Message"].lower() for phrase in ("could not find", "does not exist", "not found")
    )


if __name__ == "__main__":
    main()
