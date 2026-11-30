# What I learned building a multi-agent support workflow on AWS

I built an ISP support assistant that routes each request to a troubleshooting, billing, or escalation handler. Step Functions made the handoffs explicit. The first workflow gathers action results and drafts a reply. The second decides whether the draft can be delivered or needs a reviewer.

The most important detail was the order of the review checks. I put sensitivity ahead of confidence so a high model score cannot bypass review for a billing or account request. I also added a circuit breaker around model calls so troubleshooting can still offer basic steps during an inference outage.

I used a cheaper model for classification and reserved more capable models for drafting and reasoning. For follow-up questions, the CLI carries the conversation history forward, and accounts with Bedrock Agents Classic access can enable session memory as well.

Project source on GitHub at [amir-saeed/bedrock](https://github.com/amir-saeed/bedrock).

#awsexamprep
