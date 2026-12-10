import { defineConfig } from "@playwright/test";
import { randomBytes } from "node:crypto";

process.env.REFERRAL_TEST_PASSWORD ??= randomBytes(24).toString("hex");
const baseURL = "http://127.0.0.1:4197";
export default defineConfig({
  testDir: "./tests",
  testMatch: ["e2e/**/*.spec.ts", "accessibility/**/*.spec.ts"],
  use: { baseURL, browserName: "chromium", trace: "retain-on-failure" },
  webServer: {
    command: "node tests/fixtures/browser-server.cjs",
    url: baseURL + "/health",
    env: {
      NODE_ENV: "test",
      REFERRAL_TEST_PASSWORD: process.env.REFERRAL_TEST_PASSWORD,
    },
    reuseExistingServer: false,
  },
});
