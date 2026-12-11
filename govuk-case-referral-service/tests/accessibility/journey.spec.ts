import { test, expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { enterDetails, signIn } from "../fixtures/journey";

for (const width of [320, 1280])
  test(`representative pages pass automated WCAG and reflow checks at ${width}px`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 800 });
    async function scan(name: string) {
      await test.step(name, async () => {
        expect(
          await page.evaluate(() => document.documentElement.scrollWidth),
          name,
        ).toBeLessThanOrEqual(width);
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
    const region = page.getByRole("region", { name: "Submitted referrals" });
    if (width === 320) {
      await region.focus();
      await page.keyboard.press("ArrowRight");
      await expect
        .poll(() => region.evaluate((element) => element.scrollLeft))
        .toBeGreaterThan(0);
    }
    await page
      .getByRole("row")
      .filter({ hasText: "DEMO-AXE" })
      .first()
      .getByRole("link")
      .click();
    await scan("Detail");
  });
