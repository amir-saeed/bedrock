import { randomBytes, scrypt, timingSafeEqual } from "node:crypto";
import type { DatabaseSync } from "node:sqlite";
import { promisify } from "node:util";
import { defaultDatabasePath, openDatabase } from "./index";

const deriveKey = promisify(scrypt);
export type DemoRole = "caseworker" | "reviewer";
interface SeedAccount {
  username: string;
  password: string;
  role: DemoRole;
}

export function requireDemoEnvironment() {
  if (!["development", "test"].includes(process.env.NODE_ENV ?? "")) {
    throw new Error(
      "Local demonstration accounts require development or test mode.",
    );
  }
}

async function hashPassword(password: string) {
  const salt = randomBytes(16).toString("hex");
  const key = (await deriveKey(password, salt, 64)) as Buffer;
  return `scrypt:${salt}:${key.toString("hex")}`;
}

export async function verifyPassword(password: string, encoded?: string) {
  const parts = /^scrypt:([a-f0-9]{32}):([a-f0-9]{128})$/.exec(encoded ?? "");
  // Perform the same derivation for an unknown username.
  const key = (await deriveKey(
    password,
    parts?.[1] ?? "0".repeat(32),
    64,
  )) as Buffer;
  return !!parts && timingSafeEqual(key, Buffer.from(parts[2], "hex"));
}

export async function seedAccounts(
  database: DatabaseSync,
  accounts: SeedAccount[],
) {
  requireDemoEnvironment();
  if (
    new Set(accounts.map((account) => account.username)).size !==
    accounts.length
  ) {
    throw new Error("Each demo account needs a distinct username.");
  }
  for (const { username, password, role } of accounts) {
    if (
      !username.trim() ||
      username !== username.trim() ||
      username.length > 128 ||
      !password.trim() ||
      password.length > 512 ||
      /^<.*>$/.test(username) ||
      /^<.*>$/.test(password) ||
      !["caseworker", "reviewer"].includes(role)
    ) {
      throw new Error("Configure valid synthetic account credentials.");
    }
  }
  const hashes = await Promise.all(
    accounts.map(({ password }) => hashPassword(password)),
  );
  const find = database.prepare("SELECT role FROM users WHERE username = ?");
  const upsert = database.prepare(`
    INSERT INTO users (username, password_hash, role) VALUES (?, ?, ?)
    ON CONFLICT(username) DO UPDATE SET password_hash = excluded.password_hash
  `);
  database.exec("BEGIN IMMEDIATE");
  try {
    accounts.forEach(({ username, role }, index) => {
      const user = find.get(username);
      if (user && user.role !== role)
        throw new Error("An existing username has a different role.");
      upsert.run(username, hashes[index], role);
    });
    database.exec("COMMIT");
  } catch (error) {
    database.exec("ROLLBACK");
    throw error;
  }
}

async function main() {
  requireDemoEnvironment();
  const accounts = (["caseworker", "reviewer"] as const).map((role) => ({
    role,
    username: process.env[`DEMO_${role.toUpperCase()}_USERNAME`] ?? "",
    password: process.env[`DEMO_${role.toUpperCase()}_PASSWORD`] ?? "",
  }));
  const database = openDatabase(
    process.env.DATABASE_PATH ?? defaultDatabasePath,
  );
  try {
    await seedAccounts(database, accounts);
    console.info(JSON.stringify({ event: "demo_accounts_seeded" }));
  } finally {
    database.close();
  }
}

if (require.main === module) {
  main().catch(() => {
    console.error(JSON.stringify({ event: "demo_account_seed_failed" }));
    process.exitCode = 1;
  });
}
