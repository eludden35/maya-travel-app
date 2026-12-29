import { expect, test } from "@playwright/test";

import { tripPath } from "./support/convex";
import { signIn } from "./support/sign-in";

// Seed data (convex/seed.ts): Alice and Bob share the Lisbon trip.
test("people react to and comment on a post, and find what they saved", async ({ browser, page: bob }) => {
  test.setTimeout(90_000);
  const suffix = Date.now().toString(36);
  const alice = await (await browser.newContext()).newPage();
  await signIn(alice, "alice@example.com");
  await expect(alice.getByRole("heading", { name: /^Hello, / })).toBeVisible();
  await alice.goto(`${tripPath("Lisbon long weekend")}?tab=posts`);
  await alice.getByLabel("Write a trip note").fill(`Tram 28 ${suffix}`);
  await alice.getByRole("button", { name: "Pin to trip" }).click();
  await expect(alice.getByRole("article").filter({ hasText: suffix })).toBeVisible();

  await signIn(bob, "bob@example.com");
  const card = bob.getByRole("article").filter({ hasText: suffix });
  await card.getByRole("button", { name: "Wow, 0" }).click();
  await card.getByRole("button", { name: "Save, 0" }).click();
  await expect(card.getByRole("button", { name: "Wow, 1" })).toHaveAttribute("aria-pressed", "true");
  await card.getByRole("link", { name: "Comments, 0" }).click();
  await expect(bob).toHaveURL(/\/posts\//);
  // Both reactions survived leaving the feed.
  await expect(bob.getByRole("button", { name: "Save, 1" })).toHaveAttribute("aria-pressed", "true");
  await expect(bob.getByRole("button", { name: "Wow, 1" })).toHaveAttribute("aria-pressed", "true");
  await bob.getByLabel("Add a comment").fill(`Front seat, please ${suffix}`);
  await bob.getByRole("button", { name: "Send" }).click();
  const comments = bob.getByRole("region", { name: /^Comments/ });
  await expect(comments.getByRole("listitem").filter({ hasText: `Front seat, please ${suffix}` })).toBeVisible();
  await expect(bob.getByLabel("Add a comment")).toHaveValue("");

  await bob.goto("/saved");
  await expect(bob.getByRole("article").filter({ hasText: suffix })).toBeVisible();

  // Alice wrote the post, so she can remove comments on it.
  await alice.goto(new URL((await bob.getByRole("link", { name: "Comments, 1" }).getAttribute("href"))!, alice.url()).href);
  await alice.getByRole("button", { name: "Delete Bob Okafor's comment" }).click();
  await alice.getByRole("dialog").getByRole("button", { name: "Delete comment" }).click();
  await expect(alice.getByText(`Front seat, please ${suffix}`)).toHaveCount(0);
});
