# Multi-agent customer support

An ISP support system built from the assignment in the repository. Specialized Lambda handlers troubleshoot connections, route billing questions and escalations, and send sensitive or low-confidence drafts for human review. Two Step Functions workflows orchestrate the support turn. The AWS deployment uses Bedrock for model inference and DynamoDB for reviews and circuit state.

## Run locally

With Python 3.10 or later, run from this folder.

```sh
python3 app.py chat
```

Try “My internet connection is slow”, then “What should I try next?” to see context carry across turns. Try “Please refund my last payment” to exercise the review path. Enter a reviewed response to deliver it or press Enter to hold it. Use `/quit` to exit. You can also run one turn with `python3 app.py chat "My internet connection is slow"`.

Local mode executes the same workflow definitions and support handlers, with deterministic suggestions and an inline reviewer. Local sessions last for the lifetime of the process.

## Deploy to AWS

Install the AWS SAM CLI and configure AWS credentials. Use an AWS Region with direct access to the model IDs in `template.json`. The example below uses `us-east-1`. The model IDs are deployment parameters and must be regional, on-demand Bedrock models that support Converse.

```sh
python3 -m venv .venv
source .venv/bin/activate
python3 -m pip install -r requirements.txt
sam build --template-file template.json
sam deploy --guided --stack-name customer-support --region us-east-1
python3 app.py --stack customer-support --region us-east-1 chat
```

The CLI starts the ReAct workflow, then passes its draft to the human review workflow. It prints the request and execution IDs as it waits. In a separate terminal, an IAM-authorized reviewer can fetch the pending task and submit the customer-facing response.

```sh
python3 app.py --stack customer-support --region us-east-1 review REQUEST_ID
python3 app.py --stack customer-support --region us-east-1 review REQUEST_ID \
  --response "A billing specialist will verify the disputed charge and follow up."
```

The second workflow checks for feedback every 30 seconds. A review expires after 24 hours and delivers a generic referral to support. The table is configured to remove review items after seven days. Billing and escalation handlers create reviewable outcomes. The system has no APIs for changing billing or customer accounts. Chat operators need CloudFormation stack read and Step Functions start and describe access. Reviewers need CloudFormation stack read plus DynamoDB get and update access to the review table. Keep direct state machine access with trusted operators because executions can contain customer messages and draft replies.

### Bedrock Agent memory

The SAM stack carries the last eight conversation messages across turns. AWS accounts with existing Bedrock Agents Classic access can also set `EnableClassicAgent=true` when deploying the stack. The stack then creates and aliases the agent described in `agent-definition.json`. The troubleshooting Lambda reuses the same Bedrock session ID within a chat. For cross-session summaries, pass a stable, opaque, customer-specific identifier with `chat --memory-id CUSTOMER_ID`. Bedrock summarizes sessions after their idle timeout. [Bedrock Agents availability](https://docs.aws.amazon.com/bedrock/latest/userguide/agents-supported.html) · [Bedrock agent memory](https://docs.aws.amazon.com/bedrock/latest/userguide/agents-memory.html)

### External outage tool

Set the optional `OutageStatusUrl` SAM parameter to a trusted HTTPS endpoint that returns a small JSON object such as `{"status":"operational"}`. The other accepted values are `degraded` and `outage`. The handler calls this feed with a three-second socket timeout and sends no customer input. It can proceed if the feed is unavailable.

## Project files

| File | Purpose |
| --- | --- |
| `app.py` | Local workflow runner, AWS chat client, and reviewer CLI |
| `agent-definition.json`, `src/agent_session.py` | Bedrock Agent definition and session client |
| `workflows/react.asl.json` | Request parsing, routing, actions, reasoning, and draft generation |
| `workflows/human-review.asl.json` | Confidence checks, review polling, feedback, and delivery |
| `src/support.py` | Specialized support and review Lambda handlers |
| `src/services.py` | Model coordinator, guarded invocation, and circuit breaker |
| `iam-policy.json`, `template.json` | Bedrock model policy reference and deployable SAM resources |

The assignment’s sample model IDs can be changed via the deployment parameters where they are still available and support Converse. This project defaults to Nova Micro for classification, Nova Lite for troubleshooting replies, and Nova Pro for generation and general reasoning. The circuit tracks up to 100 recent calls per model, opens for five minutes above a 50% failure rate, and leases one recovery probe. Model calls use bounded socket timeouts, and the standalone safeguarded Lambda also uses a ten-second alarm. [Bedrock model lifecycle](https://docs.aws.amazon.com/bedrock/latest/userguide/model-lifecycle-legacy.html)

Delete the stack with `sam delete --stack-name customer-support --region us-east-1` when finished with the AWS exercise.
