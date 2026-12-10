const request = require("supertest");
const { makeFixture } = require("../fixtures/app.cjs");
const fixture = makeFixture();
afterAll(() => fixture.db.close());

const service = request(fixture.app);

test("the start page explains preparation and links to the next step without JavaScript", async () => {
  const { text } = await service
    .get("/")
    .expect(200)
    .expect("Content-Type", /text\/html/);
  expect(text).toMatch(
    /<title>[^<]*Justice Case Referral Service[^<]*<\/title>/i,
  );
  expect(text).toMatch(/<h1\b[^>]*>\s*Register a case referral\s*<\/h1>/i);
  expect(text).toMatch(/case reference/i);
  expect(text).toMatch(/synthetic|fictional/i);
  expect(text).toMatch(/demonstration/i);
  const startLink = text.match(/<a\b[^>]*href="([^"]+)"[^>]*>\s*Start now\b/i);
  expect(startLink?.[1]).toBe("/login");
  const next = await service
    .get(startLink[1])
    .expect(200)
    .expect("Content-Type", /text\/html/);
  expect(next.text).toMatch(/demonstration/i);
});

test("stylesheets and module scripts referenced by the start page are served locally", async () => {
  const { text } = await service.get("/").expect(200);
  const styles = [
    ...text.matchAll(
      /<link\b(?=[^>]*rel="stylesheet")[^>]*href="([^"]+)"[^>]*>/gi,
    ),
  ];
  const scripts = [...text.matchAll(/<script\b[^>]*src="([^"]+)"[^>]*>/gi)];
  expect(styles.length).toBeGreaterThan(0);
  expect(scripts.length).toBeGreaterThan(0);
  for (const [, path] of styles) {
    expect(path).toMatch(/^\/(?!\/)/);
    await service
      .get(path)
      .expect(200)
      .expect("Content-Type", /text\/css/);
  }
  for (const [, path] of scripts) {
    expect(path).toMatch(/^\/(?!\/)/);
    await service
      .get(path)
      .expect(200)
      .expect("Content-Type", /javascript/);
  }
});

test("unknown routes return a demonstration error page with security headers", async () => {
  const response = await service
    .get("/missing-page?private=synthetic-marker")
    .expect(404);
  expect(response.text).toMatch(/demonstration/i);
  expect(response.text).not.toMatch(
    /synthetic-marker|node_modules|Error:|\bat \S+ \(/,
  );
  expect(response.headers["content-security-policy"]).toContain(
    "default-src 'self'",
  );
  expect(response.headers["x-content-type-options"]).toBe("nosniff");
  expect(response.headers["x-powered-by"]).toBeUndefined();
});
