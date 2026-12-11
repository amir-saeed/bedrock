import { requireDemoEnvironment } from "./database/seed";
import { createApp } from "./app";
import { defaultDatabasePath, openDatabase } from "./database";

function start() {
  requireDemoEnvironment();
  const port = Number(process.env.PORT ?? 3000);
  if (!Number.isInteger(port) || port < 1 || port > 65535)
    throw new Error("Invalid port");
  const sessionSecret = process.env.SESSION_SECRET;
  if (
    !sessionSecret ||
    Buffer.byteLength(sessionSecret) < 32 ||
    sessionSecret.startsWith("<")
  )
    throw new Error("Set SESSION_SECRET");
  const database = openDatabase(
    process.env.DATABASE_PATH ?? defaultDatabasePath,
  );
  const app = createApp({ db: database, sessionSecret });
  const server = app.listen(port, process.env.HOST ?? "127.0.0.1");
  server.once("listening", () =>
    console.info(JSON.stringify({ event: "listening", port })),
  );
  server.once("error", () => {
    database.close();
    console.error(JSON.stringify({ event: "listen_failed" }));
    process.exitCode = 1;
  });
  server.once("close", () => {
    if (database.isOpen) database.close();
  });
  const stop = () => server.close();
  process.once("SIGINT", stop);
  process.once("SIGTERM", stop);
}

try {
  start();
} catch {
  console.error(JSON.stringify({ event: "startup_failed" }));
  process.exitCode = 1;
}
