const request = require("supertest");
const { randomBytes } = require("node:crypto");
const { seedAccounts } = require("../../dist/database/seed");
const { makeFixture } = require("../fixtures/app.cjs");
const password = randomBytes(24).toString("hex");
const data = {
  caseReference: "CASE-300",
  referralType: "Housing support",
  priority: "Normal",
  description: "Synthetic <example> & text",
};
function hidden(html, name) {
  const input = html.match(new RegExp('<input[^>]*name="' + name + '"[^>]*>'));
  return input?.[0].match(/value="([^"]+)"/)?.[1];
}
let fixture;
beforeEach(async () => {
  fixture = makeFixture();
  await seedAccounts(
    fixture.db,
    ["worker-a", "worker-b", "reviewer"].map((username) => ({
      username,
      password,
      role: username === "reviewer" ? "reviewer" : "caseworker",
    })),
  );
});
afterEach(() => fixture.db.close());
async function signIn(username) {
  const agent = request.agent(fixture.app);
  const login = await agent.get("/login").expect(200);
  await agent
    .post("/login")
    .type("form")
    .send({ username, password, _csrf: hidden(login.text, "_csrf") })
    .expect(303);
  return agent;
}
async function draft(agent) {
  const form = await agent.get("/referrals/new").expect(200);
  await agent
    .post("/referrals/new")
    .type("form")
    .send({ ...data, _csrf: hidden(form.text, "_csrf") })
    .expect(303);
  const review = await agent.get("/referrals/check-answers").expect(200);
  expect(review.text).toContain("&lt;example&gt;");
  return {
    _csrf: hidden(review.text, "_csrf"),
    submissionId: hidden(review.text, "submissionId"),
  };
}
test("concurrent submissions return one reference, and old retries preserve a newer draft", async () => {
  const agent = await signIn("worker-a");
  const body = await draft(agent);
  const submit = () =>
    agent.post("/referrals/submit").type("form").send(body).expect(303);
  const [first, second] = await Promise.all([submit(), submit()]);
  expect(first.headers.location).toMatch(/^\/referrals\/confirmation\//);
  expect(second.headers.location).toBe(first.headers.location);
  expect(
    fixture.db.prepare("SELECT count(*) AS n FROM referrals").get().n,
  ).toBe(1);
  const nextDraft = await draft(agent);
  expect(nextDraft.submissionId).not.toBe(body.submissionId);
  await submit();
  const review = await agent.get("/referrals/check-answers").expect(200);
  expect(hidden(review.text, "submissionId")).toBe(nextDraft.submissionId);
});
test("worker ownership covers lists, details and confirmation; reviewers can read but cannot create", async () => {
  const owner = await signIn("worker-a");
  const confirmation = (
    await owner
      .post("/referrals/submit")
      .type("form")
      .send(await draft(owner))
      .expect(303)
  ).headers.location;
  const detail = confirmation.replace("/confirmation/", "/");
  const peer = await signIn("worker-b");
  const reviewer = await signIn("reviewer");
  for (const path of [detail, confirmation]) {
    await owner.get(path).expect(200);
    await reviewer.get(path).expect(200);
    expect((await peer.get(path).expect(404)).text).not.toContain(
      data.caseReference,
    );
    expect((await request(fixture.app).get(path)).headers.location).toBe(
      "/login",
    );
  }
  expect((await peer.get("/referrals")).text).not.toContain(data.caseReference);
  expect((await reviewer.get("/referrals")).text).toContain(data.caseReference);
  const csrf = hidden((await reviewer.get("/referrals")).text, "_csrf");
  for (const path of ["/referrals/new", "/referrals/check-answers"])
    await reviewer.get(path).expect(403);
  for (const path of ["/referrals/new", "/referrals/submit"])
    await reviewer
      .post(path)
      .type("form")
      .send({ ...data, _csrf: csrf })
      .expect(403);
});
