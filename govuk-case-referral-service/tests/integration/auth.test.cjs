const { randomBytes } = require("node:crypto");
const request = require("supertest");
const { createApp } = require("../../dist/app");
const { openDatabase } = require("../../dist/database");
const { seedAccounts, verifyPassword } = require("../../dist/database/seed");

let db, app, agent, account;
const secret = () => randomBytes(32).toString("hex");
function csrf(page) {
  const input = page.text.match(/<input\b[^>]*\bname="_csrf"[^>]*>/i)?.[0];
  expect(input).toBeDefined();
  return input.match(/\bvalue="([^"]+)"/)[1];
}
async function login() {
  const page = await agent.get("/login").expect(200);
  const token = csrf(page);
  const response = await agent
    .post("/login")
    .type("form")
    .send({
      username: account.username,
      password: account.password,
      _csrf: token,
    })
    .expect(303)
    .expect("Location", "/referrals");
  return { page, token, response };
}
beforeEach(async () => {
  db = openDatabase(":memory:");
  app = createApp({ db, sessionSecret: secret() });
  agent = request.agent(app);
  account = {
    username: "synthetic-worker",
    password: secret(),
    role: "caseworker",
  };
  await seedAccounts(db, [account]);
});
afterEach(() => {
  jest.restoreAllMocks();
  db.close();
});

test("seeding updates the password without duplicating or reassigning the owner", async () => {
  const before = db.prepare("SELECT * FROM users").get();
  expect(before.password_hash).not.toContain(account.password);
  await seedAccounts(db, [{ ...account, password: secret() }]);
  const after = db.prepare("SELECT * FROM users").all();
  expect(after).toHaveLength(1);
  expect(after[0].id).toBe(before.id);
  expect(await verifyPassword(account.password, after[0].password_hash)).toBe(
    false,
  );
  await expect(
    seedAccounts(db, [{ ...account, role: "reviewer" }]),
  ).rejects.toThrow();
});

test("login rotates the session, logout destroys it and a prior token is rejected", async () => {
  const { page, token, response } = await login();
  const initialCookie = page.headers["set-cookie"][0].split(";")[0];
  const cookie = response.headers["set-cookie"][0];
  expect(cookie).toContain("HttpOnly");
  expect(cookie).toContain("SameSite=Lax");
  const authenticatedCookie = cookie.split(";")[0];
  expect(authenticatedCookie).not.toBe(initialCookie);
  await request(app)
    .get("/referrals")
    .set("Cookie", initialCookie)
    .expect("Location", "/login");
  await agent.post("/logout").type("form").send({ _csrf: token }).expect(403);
  const dashboard = await agent.get("/referrals").expect(200);
  await agent
    .post("/logout")
    .type("form")
    .send({ _csrf: csrf(dashboard) })
    .expect(303)
    .expect("Location", "/");
  await request(app)
    .get("/referrals")
    .set("Cookie", authenticatedCookie)
    .expect("Location", "/login");
});

test("expired sessions cannot open the dashboard", async () => {
  const { response } = await login();
  const cookie = response.headers["set-cookie"][0].split(";")[0];
  jest.spyOn(Date, "now").mockReturnValue(Date.now() + 31 * 60 * 1000);
  await request(app)
    .get("/referrals")
    .set("Cookie", cookie)
    .expect("Location", "/login");
});

test("login requires a CSRF token from the same session", async () => {
  await agent.post("/login").type("form").send(account).expect(403);
  const page = await request(app).get("/login").expect(200);
  await agent
    .post("/login")
    .type("form")
    .send({ ...account, _csrf: csrf(page) })
    .expect(403);
});

test("login limits failed attempts and gives a generic error", async () => {
  const token = csrf(await agent.get("/login"));
  for (let attempt = 0; attempt < 10; attempt++) {
    const result = await agent
      .post("/login")
      .type("form")
      .send({
        _csrf: token,
        username: attempt % 2 ? account.username : "unknown-demo",
        password: "wrong",
      })
      .expect(401);
    expect(result.text).toContain("Enter a valid username and password");
  }
  await agent
    .post("/login")
    .type("form")
    .send({ _csrf: token, ...account })
    .expect(429);
});

test("production environment rejects local authentication and seeding", async () => {
  const previous = process.env.NODE_ENV;
  try {
    process.env.NODE_ENV = "production";
    expect(() => createApp({ db, sessionSecret: secret() })).toThrow();
    await expect(seedAccounts(db, [account])).rejects.toThrow();
  } finally {
    process.env.NODE_ENV = previous;
  }
});

test("oversized form bodies receive a bounded generic response", async () => {
  const response = await agent
    .post("/login")
    .type("form")
    .send({ username: "synthetic-marker".repeat(1024) })
    .expect(413);
  expect(response.text).not.toContain("synthetic-marker");
  expect(response.text).toContain("Your form is too large");
});

test("anonymous information pages avoid allocating sessions", async () => {
  for (const path of ["/", "/missing", "/health"]) {
    expect(
      (await request(app).get(path)).headers["set-cookie"],
    ).toBeUndefined();
  }
  expect((await agent.get("/login")).headers["set-cookie"]).toBeDefined();
});

test("read-only browsing renews the browser cookie and session", async () => {
  const { response } = await login();
  const header = response.headers["set-cookie"][0];
  const cookie = header.split(";")[0];
  const expiry = (value) => Date.parse(/Expires=([^;]+)/i.exec(value)[1]);
  const start = Date.now();
  const clock = jest.spyOn(Date, "now").mockReturnValue(start + 20 * 60000);
  const read = () =>
    request(app).get("/referrals").set("Cookie", cookie).expect(200);
  await read();
  clock.mockReturnValue(start + 25 * 60000);
  const renewed = (await read()).headers["set-cookie"][0];
  expect(expiry(renewed)).toBeGreaterThan(expiry(header));
  clock.mockReturnValue(start + 40 * 60000);
  await read();
});
