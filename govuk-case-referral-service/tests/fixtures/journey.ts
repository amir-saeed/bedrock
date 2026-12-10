import { type Page } from "@playwright/test";

export async function signIn(page: Page, username = "synthetic-worker") {
  await page.goto("/login");
  await page.getByLabel("Username", { exact: true }).fill(username);
  await page
    .getByLabel("Password", { exact: true })
    .fill(process.env.REFERRAL_TEST_PASSWORD!);
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
}

export async function enterDetails(page: Page, reference: string) {
  await page.getByLabel("Case reference", { exact: true }).fill(reference);
  await page.getByLabel("Housing support", { exact: true }).check();
  await page.getByLabel("Normal", { exact: true }).check();
  await page
    .getByLabel("Description", { exact: true })
    .fill("Synthetic support request.");
  await page.getByRole("button", { name: "Check your answers" }).click();
}
