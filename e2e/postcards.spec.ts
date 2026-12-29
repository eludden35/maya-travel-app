import { expect, test } from "@playwright/test";

import { tripPath } from "./support/convex";
import { photo } from "./support/photo";
import { signIn } from "./support/sign-in";

// Seed data (convex/seed.ts): Bob is on Alice's Amalfi trip and follows her.
// The founder follows nobody and shares no trip with them.
const AMALFI = tripPath("Amalfi coast reunion");

test("a member plans a moment, sends a postcard from it, and only its audience sees it", async ({
  browser,
  page: alice,
}) => {
  test.setTimeout(120_000);
  const suffix = Date.now().toString(36);
  await signIn(alice, "alice@example.com");
  await expect(alice.getByRole("heading", { name: /^Hello, / })).toBeVisible();

  await alice.goto(`${AMALFI}?tab=itinerary`);
  await expect(alice.getByText("Path of the Gods", { exact: true })).toBeVisible();
  await alice.getByRole("button", { name: "Add a moment" }).click();
  const sheet = alice.getByRole("dialog", { name: "Add a moment" });
  await expect(sheet.getByLabel("What's happening?")).toBeFocused();
  await sheet.getByLabel("What's happening?").fill(`Swim ${suffix}`);
  await sheet.getByLabel("Time").fill("17:30");
  await sheet.getByRole("button", { name: "Add to itinerary" }).click();
  await expect(sheet).toBeHidden();
  await expect(alice.getByRole("listitem").filter({ hasText: `Swim ${suffix}` })).toContainText("5:30 PM");

  await alice.getByRole("button", { name: "Create" }).click();
  await alice.getByRole("button", { name: /^Write a postcard/ }).click();
  await alice.getByRole("dialog").getByRole("link", { name: /Amalfi coast reunion/ }).click();
  await expect(alice.getByRole("heading", { level: 1, name: "Write a postcard" })).toBeVisible();
  await expect(alice.getByRole("button", { name: "Mail it" })).toBeDisabled();
  await alice.getByLabel("Photos", { exact: true }).setInputFiles([await photo("a.jpg", "#3d6280"), await photo("b.jpg", "#c8862a")]);
  await alice.getByLabel(/^Describe photo 1/).fill("Blue water below the villa");
  await alice.getByLabel("Caption").fill(`Last light ${suffix}`);
  await alice.getByLabel(/^Tag it to a moment/).selectOption({ label: `Swim ${suffix}` });
  await expect(alice.getByLabel(/^Public/)).toBeDisabled();
  await alice.getByLabel(/^Followers/).check();
  await alice.getByRole("button", { name: "Mail it" }).click();

  await expect(alice).toHaveURL(/\/posts\/[0-9a-z]+$/);
  await expect(alice.getByRole("heading", { level: 1, name: `Last light ${suffix}` })).toBeVisible();
  const first = alice.getByRole("img", { name: "Blue water below the villa" });
  await expect(first).toBeVisible();
  expect(await first.evaluate((img: HTMLImageElement) => img.naturalWidth)).toBeGreaterThan(0);
  const post = new URL(alice.url()).pathname;

  // Bob gets it in his feed; the founder can't open it.
  const bob = await (await browser.newContext()).newPage();
  await signIn(bob, "bob@example.com");
  const card = bob.getByRole("article").filter({ hasText: `Last light ${suffix}` });
  await expect(card).toBeVisible();
  await expect(card.getByText(`Swim ${suffix}`)).toBeVisible();
  const founder = await (await browser.newContext()).newPage();
  await signIn(founder, "founder@example.com");
  await expect(founder.getByRole("heading", { name: /^Hello, / })).toBeVisible();
  await founder.goto(post);
  await expect(founder.getByRole("heading", { name: "Nothing here." })).toBeVisible();

  await alice.getByRole("button", { name: "Delete your postcard" }).click();
  await alice.getByRole("dialog").getByRole("button", { name: "Delete postcard" }).click();
  await expect(alice).toHaveURL(/\/$/);
  await bob.goto(post);
  await expect(bob.getByRole("heading", { name: "Nothing here." })).toBeVisible();
});

test("a profile photo saves as soon as it's picked, and can be removed", async ({ page }) => {
  await signIn(page, "bob@example.com");
  await expect(page.getByRole("heading", { name: /^Hello, / })).toBeVisible();
  await page.goto("/settings/profile");
  await page.getByLabel("Profile photo").last().setInputFiles(await photo("me.jpg", "#b8362e"));
  await expect(page.getByRole("button", { name: "Change photo" })).toBeVisible();
  await page.getByRole("button", { name: "Remove" }).click();
  await expect(page.getByRole("button", { name: "Add a photo" })).toBeVisible();
});
