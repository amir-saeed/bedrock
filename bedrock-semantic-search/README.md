# Bedrock Semantic Search

A Next.js and TypeScript interface with a small Python backend. Python embeds sample employee FAQs with Amazon Titan Text Embeddings V2, then ranks matches by cosine similarity. The interface also shows the raw query vector.

## Run locally

Use Node.js 20.9+, Python 3.10+, and AWS credentials with `bedrock:InvokeModel` permission for Titan Text Embeddings V2. The AWS SDK uses your configured credentials, such as an AWS profile. Set `AWS_REGION` if you use a supported region other than `us-east-1`.

```sh
cd bedrock-semantic-search
npm ci
python3 -m venv .venv
source .venv/bin/activate
python -m pip install -r requirements.txt
python search.py index
npm run dev
```

Open [localhost:3000](http://localhost:3000). Try “How do I access the VPN?” Re-run `python search.py index` after editing the CSV or changing the embedding model. Indexing invokes Bedrock once per FAQ, and each search invokes it once for the question.

[Amazon Titan Text Embeddings documentation](https://docs.aws.amazon.com/bedrock/latest/userguide/titan-embedding-models.html)
