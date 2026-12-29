import { expect, test } from "@playwright/test";

import { signIn } from "./support/sign-in";

// Seed data (convex/seed.ts): Alice and Bob share trips, Bob follows Alice,
// and Bob owes her on Amalfi.
test("two people message each other live", async ({ browser, page: bob }) => {
  test.setTimeout(120_000);
  const suffix = Date.now().toString(36);
  const alice = await (await browser.newContext()).newPage();
  await signIn(alice, "alice@example.com");
  await expect(alice.getByRole("heading", { name: /^Hello, / })).toBeVisible();
  await signIn(bob, "bob@example.com");
  await expect(bob.getByRole("heading", { name: /^Hello, / })).toBeVisible();

  await bob.goto("/profile/alice");
  await bob.getByRole("link", { name: "Message", exact: true }).click();
  await expect(bob).toHaveURL(/\/messages\/alice$/);
  await bob.getByLabel("About").selectOption({ label: "Amalfi coast reunion" });
  await bob.getByLabel("Message Alice Moreno").fill(`Which ferry? ${suffix} ${"The long version of it. ".repeat(6)}`);
  await bob.getByRole("button", { name: "Send" }).click();
  await expect(bob.getByRole("listitem").filter({ hasText: `Which ferry? ${suffix}` })).toContainText(
    "About Amalfi coast reunion",
  );
  await expect(bob.getByLabel("Message Alice Moreno")).toHaveValue("");

  // Alice sees the badge, opens it, and answers. Bob's screen gets it on its own.
  await alice.goto("/");
  await alice.getByRole("link", { name: /^Messages, \d+ unread$/ }).click();
  await expect(alice).toHaveURL(/\/messages$/);
  // The long line is cut short, not pushing the page sideways.
  expect(await alice.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
  await alice.getByRole("region", { name: "Messages" }).getByRole("link", { name: /Bob Okafor/ }).click();
  await expect(alice.getByText(`Which ferry? ${suffix}`).last()).toBeVisible();
  await expect(alice.getByRole("link", { name: "Messages", exact: true })).toBeVisible();
  await alice.getByLabel("Message Bob Okafor").fill(`The 9:10 ${suffix}`);
  await alice.getByRole("button", { name: "Send" }).click();
  await expect(bob.getByRole("listitem").filter({ hasText: `The 9:10 ${suffix}` })).toBeVisible({ timeout: 10_000 });

  await alice.getByRole("listitem").filter({ hasText: `The 9:10 ${suffix}` }).getByRole("button", { name: "Unsend your message" }).click();
  await alice.getByRole("dialog", { name: "Unsend this message?" }).getByRole("button", { name: "Unsend" }).click();
  await expect(alice.getByRole("listitem").filter({ hasText: `The 9:10 ${suffix}` })).toHaveCount(0);
});

test("Alice reminds Bob to settle up, and he finds it under Money", async ({ browser, page: alice }) => {
  test.setTimeout(90_000);
  await signIn(alice, "alice@example.com");
  await alice.getByRole("link", { name: /Next up/ }).waitFor();
  await alice.goto("/trips");
  await alice.getByRole("link", { name: /Amalfi coast reunion/ }).click();
  await alice.getByRole("link", { name: "Money", exact: true }).click();
  await alice.getByRole("button", { name: "Remind Bob Okafor" }).click();
  await expect(alice.getByText("Reminder sent.")).toBeVisible();

  const bob = await (await browser.newContext()).newPage();
  await signIn(bob, "bob@example.com");
  await bob.getByRole("link", { name: /^Notifications, \d+ unread$/ }).click();
  await expect(bob.getByRole("heading", { level: 1, name: "Notifications" })).toBeVisible();
  await expect(bob.getByRole("link", { name: "Notifications", exact: true })).toBeVisible();
  await bob.getByRole("link", { name: "Money", exact: true }).click();
  await bob.getByRole("link", { name: /Alice Moreno asked you to settle up in Amalfi coast reunion/ }).click();
  await expect(bob).toHaveURL(/tab=money$/);
});
