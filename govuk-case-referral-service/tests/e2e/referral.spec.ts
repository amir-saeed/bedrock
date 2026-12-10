import { expect, test } from "@playwright/test";
import { signIn, enterDetails } from "../fixtures/journey";

test.use({ javaScriptEnabled: false });
test("caseworker can correct, submit and retrieve a referral without JavaScript", async ({
  page,
}) => {
  await signIn(page);
  await page.getByRole("link", { name: "Create a referral" }).click();
  await page.getByRole("button", { name: "Check your answers" }).click();
  await expect(
    page.getByRole("heading", { name: "There is a problem" }),
  ).toBeVisible();
  const link = page.getByRole("link", { name: /Enter a case reference/ });
  await link.focus();
  await page.keyboard.press("Enter");
  await expect(
    page.getByLabel("Case reference", { exact: true }),
  ).toBeFocused();
  await enterDetails(page, "DEMO-E2E");
  await page.getByRole("link", { name: "Change description" }).click();
  await expect(page.getByLabel("Description", { exact: true })).toHaveValue(
    "Synthetic support request.",
  );
  await page
    .getByLabel("Description", { exact: true })
    .fill("Updated synthetic request.");
  await page.getByRole("button", { name: "Check your answers" }).click();
  await expect(page.getByText("Updated synthetic request.")).toBeVisible();
  await page.getByRole("button", { name: "Submit referral" }).click();
  await expect(
    page.getByRole("heading", { name: "Referral submitted" }),
  ).toBeVisible();
  const confirmation = page.url();
  const reference = confirmation.split("/").pop()!;
  await page.getByRole("link", { name: "View existing referrals" }).click();
  await page.getByRole("link", { name: reference }).click();
  await expect(page.getByText("Updated synthetic request.")).toBeVisible();
  const detail = page.url();
  await page.getByRole("button", { name: "Sign out" }).click();
  await page.goto(detail);
  await expect(page).toHaveURL(/\/login$/);
  await signIn(page, "synthetic-peer");
  await expect(page.getByRole("link", { name: reference })).toHaveCount(0);
  for (const path of [confirmation, detail])
    expect((await page.goto(path))?.status()).toBe(404);
  await page.getByRole("button", { name: "Sign out" }).click();
  await signIn(page, "synthetic-reviewer");
  await page.getByRole("link", { name: reference }).click();
  await expect(page.getByText("Updated synthetic request.")).toBeVisible();
  expect((await page.goto("/referrals/new"))?.status()).toBe(403);
});
