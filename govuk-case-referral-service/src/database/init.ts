import { defaultDatabasePath, openDatabase } from "./index";

try {
  const database = openDatabase(
    process.env.DATABASE_PATH ?? defaultDatabasePath,
  );
  database.close();
  console.info(JSON.stringify({ event: "database_initialised" }));
} catch {
  console.error(JSON.stringify({ event: "database_initialisation_failed" }));
  process.exitCode = 1;
}
