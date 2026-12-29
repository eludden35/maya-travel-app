import { expect, test } from "@playwright/test";

import { signIn } from "./support/sign-in";

// Seed data (convex/seed.ts): Bob shares Alice's Lisbon and Amalfi trips and
// isn't in her public Joshua Tree trip. The founder shares none of them.
test("a profile shows shared and public trips, and its owner can edit it", async ({
  browser,
  page: bob,
}) => {
  test.setTimeout(90_000);
  await signIn(bob, "bob@example.com");
  await expect(bob.getByRole("heading", { name: /^Hello, / })).toBeVisible();

  await bob.goto("/profile/alice");
  await expect(bob.getByRole("heading", { level: 1, name: "Alice Moreno" })).toBeVisible();
  const trips = bob.getByRole("region", { name: "Trips" });
  await expect(trips.getByRole("link", { name: /Lisbon long weekend/ })).toBeVisible();
  await expect(trips.getByRole("link", { name: /Joshua Tree climbing/ })).toBeVisible();

  // Someone who shares no trip sees only the public one.
  const context = await browser.newContext();
  const founder = await context.newPage();
  await signIn(founder, "founder@example.com");
  await expect(founder.getByRole("heading", { name: /^Hello, / })).toBeVisible();
  await founder.goto("/profile/alice");
  await expect(founder.getByRole("link", { name: /Joshua Tree climbing/ })).toBeVisible();
  await expect(founder.getByText("Lisbon long weekend")).toHaveCount(0);
  await context.close();

  const bio = `Window seat. ${Date.now().toString(36)}`;
  await bob.goto("/profile/bob");
  await bob.getByRole("link", { name: "Edit profile" }).click();
  await bob.getByLabel(/^Bio/).fill(bio);
  await bob.getByRole("button", { name: "Save profile" }).click();
  await expect(bob).toHaveURL(/\/profile\/bob$/);
  await expect(bob.getByText(bio)).toBeVisible();

  await bob.goto("/profile/nobody_here");
  await expect(bob.getByRole("heading", { name: "Nothing here." })).toBeVisible();
});

test("Create picks a trip, then opens the right screen", async ({ page }) => {
  await signIn(page, "bob@example.com");
  await expect(page.getByRole("heading", { name: /^Hello, / })).toBeVisible();
  await page.getByRole("button", { name: "Create" }).click();
  await page.getByRole("button", { name: /^Split an expense/ }).click();
  await page.getByRole("dialog").getByRole("link", { name: /Lisbon long weekend/ }).click();
  await expect(page).toHaveURL(/\/expenses\/new$/);
  await expect(page.getByRole("heading", { level: 1, name: "Add expense" })).toBeVisible();
  await expect(page.getByRole("dialog")).toHaveCount(0);
});
