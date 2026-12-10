const request = require("supertest");
const { createApp } = require("../../dist/app");

test("GET /health returns only the public liveness status", async () => {
  await request(createApp())
    .get("/health")
    .expect(200)
    .expect("Content-Type", /application\/json/)
    .expect({ status: "ok" });
});
