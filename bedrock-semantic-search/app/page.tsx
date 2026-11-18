"use client";

import { useState, type FormEvent } from "react";

type SearchResult = { Question: string; Answer: string; Category: string; score: number };
type SearchResponse = { results: SearchResult[]; embedding: number[] };

export default function Home() {
  const [question, setQuestion] = useState("");
  const [data, setData] = useState<SearchResponse | null>(null);
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);

  async function search(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPending(true);
    setData(null);
    setError("");
    try {
      const response = await fetch("/api/search", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ question }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error);
      setData(result);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Search failed.");
    } finally {
      setPending(false);
    }
  }

  return (
    <main>
      <h1>Bedrock Semantic Search</h1>
      <form onSubmit={search}>
        <label htmlFor="question">Ask a question about the company</label>
        <div className="search">
          <input id="question" value={question} onChange={(event) => setQuestion(event.target.value)}
            placeholder="How do I access the VPN?" required maxLength={2000} />
          <button disabled={pending || !question.trim()}>{pending ? "Searching…" : "Search"}</button>
        </div>
      </form>
      {error && <p role="alert">{error}</p>}
      {data && (
        <section aria-labelledby="results">
          <h2 id="results">Closest matches</h2>
          {data.results.length === 0 && <p>No entries found.</p>}
          {data.results.map((result, index) => (
            <article key={index}>
              <small>{result.Category} · Similarity {result.score.toFixed(3)}</small>
              <h3>{result.Question}</h3>
              <p>{result.Answer}</p>
            </article>
          ))}
          <details>
            <summary>View query embedding ({data.embedding.length} dimensions)</summary>
            <pre>{JSON.stringify(data.embedding, null, 2)}</pre>
          </details>
        </section>
      )}
    </main>
  );
}
