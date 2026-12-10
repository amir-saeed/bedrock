import { createApp } from "./app";
import { defaultDatabasePath, openDatabase } from "./database";

function start() {
  if (
    !["development", "test"].includes(process.env.NODE_ENV ?? "development")
  ) {
    throw new Error("Unsupported environment");
  }
  const port = Number(process.env.PORT ?? 3000);
  if (!Number.isInteger(port) || port < 1 || port > 65535)
    throw new Error("Invalid port");
  const app = createApp();
  const database = openDatabase(
    process.env.DATABASE_PATH ?? defaultDatabasePath,
  );
  const server = app.listen(port, "127.0.0.1");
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
