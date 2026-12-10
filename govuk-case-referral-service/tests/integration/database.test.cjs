const { mkdtempSync, rmSync } = require("node:fs");
const { tmpdir } = require("node:os");
const { join } = require("node:path");
const { openDatabase } = require("../../dist/database/index.js");

describe("local SQLite persistence", () => {
  let directory;
  let path;
  let database;

  beforeEach(() => {
    directory = mkdtempSync(join(tmpdir(), "referral-test-"));
    path = join(directory, "data", "referrals.sqlite");
    database = openDatabase(path);
    database
      .prepare(
        "INSERT INTO users (username, password_hash, role) VALUES (?, ?, ?)",
      )
      .run("synthetic-worker", "synthetic-hash-fixture", "caseworker");
  });

  afterEach(() => {
    database?.close();
    rmSync(directory, { recursive: true, force: true });
  });

  function insertReferral(
    reference,
    submission,
    owner = 1,
    status = "Submitted",
  ) {
    return database
      .prepare(
        `
      INSERT INTO referrals
        (reference, case_reference, referral_type, priority, description,
         owner_user_id, submission_id, status)
      VALUES (?, 'CASE-001', 'Other', 'Normal', 'Synthetic referral', ?, ?, ?)
    `,
      )
      .run(reference, owner, submission, status);
  }

  test("repeat initialisation preserves a referral and its owner", () => {
    insertReferral("REF-001", "submission-1");
    database.close();
    database = undefined;
    database = openDatabase(path);

    expect(
      database
        .prepare(
          `
      SELECT r.reference, r.status, u.username
      FROM referrals r JOIN users u ON r.owner_user_id = u.id
    `,
        )
        .all(),
    ).toEqual([
      {
        reference: "REF-001",
        status: "Submitted",
        username: "synthetic-worker",
      },
    ]);
  });

  test("enforces ownership, status and unique submission identifiers and references", () => {
    insertReferral("REF-001", "submission-1");
    expect(() => insertReferral("REF-002", "submission-2", 999)).toThrow(
      /FOREIGN KEY/,
    );
    expect(() =>
      insertReferral("REF-002", "submission-2", 1, "Unknown"),
    ).toThrow(/CHECK/);
    expect(() => insertReferral("REF-001", "submission-2")).toThrow(/UNIQUE/);
    expect(() => insertReferral("REF-002", "submission-1")).toThrow(/UNIQUE/);
  });

  test("enforces required credentials, unique usernames and the two allowed roles", () => {
    const user = database.prepare(
      "INSERT INTO users (username, password_hash, role) VALUES (?, ?, ?)",
    );
    expect(() => user.run("synthetic-worker", "fixture", "caseworker")).toThrow(
      /UNIQUE/,
    );
    expect(() => user.run("second", null, "reviewer")).toThrow(/NOT NULL/);
    expect(() => user.run("second", "fixture", "other")).toThrow(/CHECK/);
    expect(() => user.run("second", "fixture", "reviewer")).not.toThrow();
  });
});
