const { makeFixture } = require("./app.cjs");
const { seedAccounts } = require("../../dist/database/seed");
async function start() {
  const { app, db } = makeFixture();
  const password = process.env.REFERRAL_TEST_PASSWORD;
  await seedAccounts(db, [
    { username: "synthetic-worker", role: "caseworker", password },
    { username: "synthetic-reviewer", role: "reviewer", password },
    { username: "synthetic-peer", role: "caseworker", password },
  ]);
  const server = app.listen(4197, "127.0.0.1");
  process.once("SIGTERM", () => server.close(() => db.close()));
}
start().catch(() => {
  console.error("Test server startup failed");
  process.exitCode = 1;
});
