import { readFile } from "node:fs/promises";

import { expect, test } from "@playwright/test";

import { signIn } from "./support/sign-in";

test("someone downloads their data, deletes their account and can start again", async ({ page }) => {
  const suffix = Date.now().toString(36);
  const email = `leaver-${suffix}@example.com`;
  await signIn(page, email);
  await expect(page).toHaveURL(/\/onboarding\/handle/);
  await page.getByRole("textbox", { name: /^Handle/ }).fill(`leaver_${suffix}`);
  await page.getByRole("textbox", { name: /^Display name/ }).fill("Leaver");
  await page.getByLabel(/I have read and agree/).check();
  await page.getByRole("button", { name: "Mail it" }).click();
  await expect(page.getByRole("heading", { name: "Hello, Leaver" })).toBeVisible();

  await page.goto("/settings/account");
  const downloading = page.waitForEvent("download");
  await page.getByRole("link", { name: "Download your data" }).click();
  const file = await downloading;
  expect(file.suggestedFilename()).toMatch(/^jettison-\d{4}-\d{2}-\d{2}\.json$/);
  expect(JSON.parse(await readFile(await file.path(), "utf8")).account.email).toBe(email);

  const remove = page.getByRole("button", { name: "Delete my account" });
  await page.getByLabel(/to confirm/).fill("someone_else");
  await expect(remove).toBeDisabled();
  await page.getByLabel(/to confirm/).fill(`leaver_${suffix}`);
  await remove.click();
  await expect(page.getByRole("heading", { name: "Your account is deleted." })).toBeVisible();

  // Signed out, and the same address is a new person.
  await page.goto("/trips");
  await expect(page).toHaveURL(/\/auth\/sign-in/);
  await signIn(page, email);
  await expect(page).toHaveURL(/\/onboarding\/handle/);
});

test("an unsettled trip blocks deleting", async ({ page }) => {
  await signIn(page, "alice@example.com");
  await expect(page.getByRole("heading", { name: /^Hello, / })).toBeVisible();
  await page.goto("/settings/account");
  await expect(page.getByText(/aren't settled yet/)).toBeVisible();
  await expect(page.getByRole("button", { name: "Delete my account" })).toHaveCount(0);
});
