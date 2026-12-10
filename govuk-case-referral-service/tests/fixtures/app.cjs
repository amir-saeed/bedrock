const { randomBytes } = require("node:crypto");
const { createApp } = require("../../dist/app");
const { openDatabase } = require("../../dist/database");

exports.makeFixture = function makeFixture() {
  const db = openDatabase(":memory:");
  const sessionSecret = randomBytes(32).toString("hex");
  return { db, app: createApp({ db, sessionSecret }) };
};
