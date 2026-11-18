import csv
import json
import os
from pathlib import Path
import sys
from tempfile import NamedTemporaryFile

MODEL = "amazon.titan-embed-text-v2:0"
DATA = Path(__file__).resolve().parent
INDEX = DATA / "index.json"


def main():
    if sys.argv[1:] == ["index"]:
        mode = "index"
    elif len(sys.argv) == 3 and sys.argv[1] == "search":
        mode = "search"
    else:
        raise SystemExit("Usage: search.py index | search <question>")

    if mode == "index":
        with (DATA / "knowledge_base.csv").open(encoding="utf-8", newline="") as source:
            rows = list(csv.DictReader(source))
    else:
        if not INDEX.exists():
            print(json.dumps({"error": "Build the search index first with python search.py index."}))
            return
        rows = json.loads(INDEX.read_text(encoding="utf-8"))

    import boto3

    client = boto3.client("bedrock-runtime", region_name=os.getenv("AWS_REGION", "us-east-1"))

    def embed(text):
        response = client.invoke_model(
            modelId=MODEL,
            contentType="application/json",
            accept="application/json",
            body=json.dumps({"inputText": text, "normalize": True}),
        )
        return json.load(response["body"])["embedding"]

    if mode == "index":
        for row in rows:
            row["embedding"] = embed(f"{row['Question']} {row['Answer']}")
        with NamedTemporaryFile(mode="w", encoding="utf-8", dir=DATA, delete=False) as output:
            temporary = Path(output.name)
            try:
                json.dump(rows, output)
                output.close()
                temporary.replace(INDEX)
            finally:
                temporary.unlink(missing_ok=True)
        print(f"Indexed {len(rows)} entries.")
        return

    query = embed(sys.argv[2])
    results = []
    for row in rows:
        # The dot product of unit vectors is cosine similarity.
        score = sum(a * b for a, b in zip(query, row["embedding"], strict=True))
        results.append({key: row[key] for key in ("Question", "Answer", "Category")} | {"score": score})
    results.sort(key=lambda row: row["score"], reverse=True)
    print(json.dumps({"results": results[:4], "embedding": query}))


if __name__ == "__main__":
    main()
