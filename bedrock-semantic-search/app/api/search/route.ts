import { execFile } from "node:child_process";
import { join } from "node:path";
import { promisify } from "node:util";

export const runtime = "nodejs";
const run = promisify(execFile);

export async function POST(request: Request) {
  const body = await request.json().catch(() => null);
  const question = typeof body?.question === "string" ? body.question.trim() : "";
  if (!question || question.length > 2000) {
    return Response.json({ error: "Enter a question of up to 2,000 characters." }, { status: 400 });
  }

  try {
    const { stdout } = await run(
      process.env.PYTHON_BIN || "python3",
      [join(process.cwd(), "search.py"), "search", question],
      { timeout: 30_000 },
    );
    const data = JSON.parse(stdout);
    return Response.json(data, { status: data.error ? 503 : 200 });
  } catch {
    return Response.json(
      { error: "Search failed. Check the Python environment and AWS configuration." },
      { status: 502 },
    );
  }
}
