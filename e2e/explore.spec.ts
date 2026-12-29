import { expect, test } from "@playwright/test";

import { signIn } from "./support/sign-in";

// Seed data (convex/seed.ts): Alice's Joshua Tree trip is public; Bob isn't on it.
test("Bob finds a public trip, asks to join, and Alice lets him in", async ({ browser, page: bob }) => {
  test.setTimeout(120_000);
  await signIn(bob, "bob@example.com");
  await expect(bob.getByRole("heading", { name: /^Hello, / })).toBeVisible();
  await bob.getByRole("link", { name: "Explore" }).click();
  await expect(bob.getByRole("heading", { level: 1, name: "Explore" })).toBeVisible();
  const found = bob.getByRole("region", { name: "Trips" }).getByRole("link", { name: /Joshua Tree climbing/ });
  await expect(found).toBeVisible();
  // His private trips aren't here, even for him.
  await expect(bob.getByText("Amalfi coast reunion")).toHaveCount(0);

  await bob.getByLabel("Vibe").selectOption("Snow");
  await expect(bob).toHaveURL(/vibe=Snow/);
  await expect(bob.getByText("Nothing matches.")).toBeVisible();
  await bob.getByLabel("Vibe").selectOption("Desert");
  await expect(found).toBeVisible();

  await bob.getByRole("navigation", { name: "View" }).getByRole("link", { name: "Map" }).click();
  const map = bob.getByRole("region", { name: "Map of public trips" });
  await map.getByRole("button", { name: "Joshua Tree climbing" }).click();
  await map.getByRole("link", { name: /Joshua Tree climbing/ }).click();

  await expect(bob.getByRole("heading", { level: 1, name: "Joshua Tree climbing" })).toBeVisible();
  await bob.getByLabel(/Say hello/).fill("I can belay.");
  await bob.getByRole("button", { name: "Ask to join" }).click();
  await expect(bob.getByRole("heading", { name: "You asked to join." })).toBeVisible();
  const trip = bob.url();

  const alice = await (await browser.newContext()).newPage();
  await signIn(alice, "alice@example.com");
  await alice.getByRole("link", { name: /^Notifications, \d+ unread$/ }).click();
  await alice.getByRole("link", { name: /Bob Okafor asked to join Joshua Tree climbing/ }).click();
  await expect(alice.getByText("I can belay.")).toBeVisible();
  await alice.getByRole("button", { name: "Accept Bob Okafor" }).click();
  await alice.getByRole("dialog").getByRole("button", { name: "Add to trip" }).click();
  await expect(alice.getByText("I can belay.")).toHaveCount(0);

  await bob.goto(trip);
  await expect(bob.getByRole("navigation", { name: "Trip sections" })).toBeVisible();
  await bob.goto("/notifications");
  await expect(bob.getByRole("link", { name: /Alice Moreno said yes/ })).toBeVisible();

  // Leave it as it was: money.spec.ts needs Bob outside this trip.
  await bob.goto(`${trip}?tab=members`);
  await bob.getByRole("button", { name: "Leave trip" }).click();
  await bob.getByRole("dialog").getByRole("button", { name: "Leave trip" }).click();
  await expect(bob).toHaveURL(/\/trips$/);
});

test("search finds trips and people, but not someone else's private trip", async ({ page: founder }) => {
  await signIn(founder, "founder@example.com");
  await expect(founder.getByRole("heading", { name: /^Hello, / })).toBeVisible();
  await founder.getByRole("link", { name: "Search" }).click();
  await founder.getByRole("searchbox").last().fill("alice");
  await founder.getByRole("searchbox").last().press("Enter");
  await expect(founder.getByRole("link", { name: /Alice Moreno/ })).toBeVisible();
  await founder.goto("/search?q=joshua");
  await expect(founder.getByRole("link", { name: /Joshua Tree climbing/ })).toBeVisible();
  await founder.goto("/search?q=lisbon");
  await expect(founder.getByText("Nothing for “lisbon”.")).toBeVisible();
});
