import { test, expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { enterDetails, signIn } from "../fixtures/journey";

test("representative referral pages meet automated WCAG A and AA checks", async ({
  page,
}) => {
  async function scan(name: string) {
    await test.step(name, async () => {
      const result = await new AxeBuilder({ page })
        .withTags([
          "wcag2a",
          "wcag2aa",
          "wcag21a",
          "wcag21aa",
          "wcag22a",
          "wcag22aa",
        ])
        .analyze();
      expect(
        result.violations.map(({ id, nodes }) => ({
          id,
          targets: nodes.map((n) => n.target),
        })),
      ).toEqual([]);
    });
  }
  await page.goto("/");
  await scan("Start");
  await page.goto("/login");
  await scan("Sign in");
  await signIn(page);
  await page.goto("/referrals/new");
  await scan("Enter details");
  await page.getByRole("button", { name: "Check your answers" }).click();
  await scan("Validation errors");
  await enterDetails(page, "DEMO-AXE");
  await scan("Check answers");
  await page.getByRole("button", { name: "Submit referral" }).click();
  await scan("Confirmation");
  await page.getByRole("link", { name: "View existing referrals" }).click();
  await scan("Dashboard");
});
