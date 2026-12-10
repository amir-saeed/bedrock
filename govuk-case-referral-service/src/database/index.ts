import { closeSync, mkdirSync, openSync } from "node:fs";
import { dirname } from "node:path";
import { DatabaseSync } from "node:sqlite";

export const defaultDatabasePath = "./data/referrals.sqlite";

export function openDatabase(path: string): DatabaseSync {
  if (!path.trim()) {
    throw new Error("A database path is required.");
  }

  if (path !== ":memory:") {
    mkdirSync(dirname(path), { recursive: true, mode: 0o700 });
    // Create new files privately and preserve an existing database on restart.
    closeSync(openSync(path, "a", 0o600));
  }

  const database = new DatabaseSync(path, {
    enableForeignKeyConstraints: true,
  });
  try {
    database.exec(`
      PRAGMA busy_timeout = 5000;
      BEGIN IMMEDIATE;
      CREATE TABLE IF NOT EXISTS users (
        id INTEGER PRIMARY KEY,
        username TEXT NOT NULL UNIQUE,
        password_hash TEXT NOT NULL,
        role TEXT NOT NULL CHECK (role IN ('caseworker', 'reviewer')),
        created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
      ) STRICT;
      CREATE TABLE IF NOT EXISTS referrals (
        id INTEGER PRIMARY KEY,
        reference TEXT NOT NULL UNIQUE,
        case_reference TEXT NOT NULL,
        referral_type TEXT NOT NULL,
        priority TEXT NOT NULL,
        description TEXT NOT NULL,
        status TEXT NOT NULL DEFAULT 'Submitted' CHECK (status = 'Submitted'),
        owner_user_id INTEGER NOT NULL REFERENCES users(id),
        submission_id TEXT NOT NULL UNIQUE,
        created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
      ) STRICT;
      COMMIT;
    `);
    return database;
  } catch (error) {
    // Closing the connection rolls back an unfinished schema transaction.
    database.close();
    throw error;
  }
}
