const request = require("supertest");
const { makeFixture } = require("../fixtures/app.cjs");
const fixture = makeFixture();
afterAll(() => fixture.db.close());

test("GET /health returns only the public liveness status", async () => {
  await request(fixture.app)
    .get("/health")
    .expect(200)
    .expect("Content-Type", /application\/json/)
    .expect({ status: "ok" });
});
