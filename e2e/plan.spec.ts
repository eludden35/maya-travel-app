import AxeBuilder from "@axe-core/playwright";
import { devices, expect, test, type Page } from "@playwright/test";

import { tripPath } from "./support/convex";
import { signIn } from "./support/sign-in";

// Seed data (convex/seed.ts): Alice organizes the Amalfi trip and Bob is in it.
const AMALFI = tripPath("Amalfi coast reunion");

const TAGS = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"];

/** The Plan tab with real options on it, which the seed doesn't have. */
async function expectAccessible(page: Page) {
  // Scan the screen at rest: mid-move, a card is briefly squashed or overlapping.
  await page.waitForTimeout(700);
  // Target size is left to accessibility.spec.ts, which scans from the top of the page: scrolled,
  // the sticky top bar covers part of whatever is under it and the rule reads that as too small.
  const { violations } = await new AxeBuilder({ page }).withTags(TAGS).disableRules(["target-size"]).analyze();
  expect(violations.map((v) => `${v.id}: ${v.nodes.slice(0, 2).map((n) => n.html.slice(0, 160)).join(" | ")}`)).toEqual([]);
  expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
}

async function addOption(page: Page, name: string, price: string) {
  await page.getByRole("button", { name: "Add an option" }).click();
  const sheet = page.getByRole("dialog");
  await sheet.getByLabel("Name").fill(name);
  await sheet.getByLabel(/Total price/).fill(price);
  await sheet.getByRole("button", { name: "Add option" }).click();
  await expect(sheet).toBeHidden();
}

test("two people settle where to stay, and one does their own thing", async ({ browser }) => {
  test.setTimeout(120_000);
  const aliceContext = await browser.newContext({ ...devices["Pixel 7"] });
  const bobContext = await browser.newContext({ ...devices["Pixel 7"] });
  try {
    const alice = await aliceContext.newPage();
    const bob = await bobContext.newPage();
    await signIn(alice, "alice@example.com");
    await signIn(bob, "bob@example.com");

    // The organizer opens the question and adds two places.
    await alice.goto(AMALFI);
    await alice.getByRole("button", { name: /stay decision/ }).click();
    const sheet = alice.getByRole("dialog");
    await sheet.getByLabel("What are you deciding?").fill("Where we stay in Amalfi");
    await sheet.getByRole("button", { name: "Open the decision" }).click();
    await expect(sheet).toBeHidden();
    await addOption(alice, "Villa Lemoni", "4200");
    await addOption(alice, "Hotel Marina", "5100");

    // A member can't lock, but can answer; the organizer sees it without reloading.
    await bob.goto(AMALFI);
    await expect(bob.getByRole("heading", { name: "Villa Lemoni" })).toBeVisible();
    await expect(bob.getByRole("button", { name: /Lock this in/ })).toHaveCount(0);
    // The top of the tab says what to do next.
    await expect(bob.getByText("Say what you'd like: Where we stay in Amalfi")).toBeVisible();
    await bob.getByRole("button", { name: /^Love it/ }).first().click();
    await alice.getByRole("button", { name: /^Love it/ }).first().click();
    await expect(alice.getByText("Leading").first()).toBeVisible({ timeout: 10_000 });
    await expect(alice.getByText("Ready to lock: Where we stay in Amalfi")).toBeVisible({ timeout: 10_000 });
    await alice.getByRole("button", { name: /Review and lock/ }).click();
    await expectAccessible(alice);

    // Locking takes two taps, and reaches the other person.
    await alice.getByRole("button", { name: "Lock this in: Villa Lemoni" }).click();
    await alice.getByRole("button", { name: "Tap again to lock it in: Villa Lemoni" }).click();
    await expect(alice.getByText("2 going with the plan")).toBeVisible({ timeout: 10_000 });
    await expect(bob.getByText("2 going with the plan")).toBeVisible({ timeout: 10_000 });
    await expect(bob.getByText("Everything is decided")).toBeVisible();

    // Nobody is forced: Bob steps out, and the cost is split without him.
    await bob.getByRole("radio", { name: "Doing my own thing" }).click();
    await expect(alice.getByText(/Bob Okafor is doing their own thing/)).toBeVisible({ timeout: 10_000 });
    await alice.getByRole("button", { name: "I paid, split it" }).click();
    await alice.getByRole("button", { name: /Tap again to add the expense/ }).click();
    await expect(alice.getByText(/The cost is split/)).toBeVisible();
    await expectAccessible(alice);
    await expectAccessible(bob);

    // Things to do: anyone adds an idea, people say what they're in for, a planner schedules it.
    await bob.getByRole("button", { name: "Add an idea" }).click();
    const ideaSheet = bob.getByRole("dialog");
    await ideaSheet.getByLabel("Name").fill("Boat to Capri");
    await ideaSheet.getByRole("button", { name: "Add idea" }).click();
    await expect(ideaSheet).toBeHidden();
    await bob.getByRole("group", { name: "Quick answer: Boat to Capri" }).getByRole("button", { name: "I'm in" }).click();
    await expect(bob.getByRole("group", { name: "Quick answer: Boat to Capri" })).toHaveCount(0);
    await expect(bob.getByRole("button", { name: /Put on itinerary/ })).toHaveCount(0);
    await expect(alice.getByText("1 idea to weigh in on")).toBeVisible({ timeout: 10_000 });
    await alice.getByRole("group", { name: "Quick answer: Boat to Capri" }).getByRole("button", { name: "Maybe" }).click();
    await alice.getByRole("button", { name: "Put on itinerary: Boat to Capri" }).click();
    const when = alice.getByRole("dialog");
    await when.getByLabel("Day").fill("2027-06-12");
    await when.getByRole("button", { name: "Put it on the itinerary" }).click();
    await expect(when).toBeHidden();
    await expect(bob.getByText(/On the itinerary · Jun 12/)).toBeVisible({ timeout: 10_000 });
    await expectAccessible(alice);
    await expectAccessible(bob);

    // Flights: a planner suggests when to land, each person adds their own, nobody has to fly.
    await alice.getByRole("button", { name: "Suggest when to land" }).click();
    const targetSheet = alice.getByRole("dialog");
    await targetSheet.getByRole("combobox", { name: "Land at" }).fill("Naples");
    await expectAccessible(alice);
    await targetSheet.getByRole("option", { name: /^NAP/ }).click();
    await targetSheet.getByLabel(/Land before/).fill("17:00");
    await targetSheet.getByRole("button", { name: "Save the suggestion" }).click();
    await expect(targetSheet).toBeHidden();
    await expect(bob.getByRole("button", { name: "Suggest when to land" })).toHaveCount(0);
    await expect(bob.getByText("Aim to land at NAP · Naples")).toBeVisible({ timeout: 10_000 });
    await bob.getByRole("button", { name: "Go to flights" }).click();
    await bob.getByRole("button", { name: "Add your flight" }).click();
    const flightSheet = bob.getByRole("dialog");
    await flightSheet.getByRole("combobox", { name: "From" }).fill("JFK");
    await flightSheet.getByRole("option", { name: /^JFK/ }).click();
    await expect(flightSheet.getByRole("link", { name: /Search JFK to NAP on Google Flights/ })).toHaveAttribute("href", /google\.com\/travel\/flights\?q=Flights%20from%20JFK%20to%20NAP/);
    await flightSheet.getByLabel(/Lands at/).fill("19:30");
    await flightSheet.getByRole("button", { name: "Save", exact: true }).click();
    await expect(flightSheet).toBeHidden();
    await expect(alice.getByText("2.5 h after the window")).toBeVisible({ timeout: 10_000 });
    await alice.getByRole("button", { name: "Add your flight" }).click();
    const ownSheet = alice.getByRole("dialog");
    await ownSheet.getByLabel(/I'm not flying/).check();
    await ownSheet.getByLabel(/Note/).fill("Driving down from Rome");
    await ownSheet.getByRole("button", { name: "Save", exact: true }).click();
    await expect(ownSheet).toBeHidden();
    await expect(bob.getByText("Getting there another way: Driving down from Rome")).toBeVisible({ timeout: 10_000 });
    await expectAccessible(alice);
    await expectAccessible(bob);

    // Getting around: a leg with a rental that doesn't seat everyone says so.
    await alice.getByRole("button", { name: "Add a ride decision" }).click();
    const legSheet = alice.getByRole("dialog");
    await legSheet.getByLabel("What are you deciding?").fill("Airport to the villa");
    await legSheet.getByRole("button", { name: "Open the decision" }).click();
    await expect(legSheet).toBeHidden();
    await alice.getByRole("button", { name: "Add an option" }).click();
    const rideSheet = alice.getByRole("dialog");
    await rideSheet.getByRole("button", { name: "Add option" }).click();
    await expect(rideSheet.getByRole("alert")).toHaveText("Pick how you'd get there.");
    await rideSheet.getByRole("radio", { name: /Rental car/ }).check();
    await rideSheet.getByLabel("Name").fill("Rental van");
    await rideSheet.getByLabel(/Seats/).fill("1");
    await rideSheet.getByLabel(/Who drives/).selectOption({ label: "Bob Okafor" });
    await rideSheet.getByRole("button", { name: "Add option" }).click();
    await expect(rideSheet).toBeHidden();
    await bob.getByRole("button", { name: "Have your say" }).click();
    await expect(bob.getByText("1 seat for 2 people: 1 will need another way")).toBeVisible({ timeout: 10_000 });
    await expect(bob.getByText("You drive")).toBeVisible();
    await expectAccessible(alice);
    await expectAccessible(bob);

    // The stay and the idea are on the itinerary.
    await alice.goto(`${AMALFI}?tab=itinerary`);
    await expect(alice.getByText("Stay: Villa Lemoni").first()).toBeVisible();
    await expect(alice.getByText("Boat to Capri").first()).toBeVisible();
  } finally {
    await aliceContext.close();
    await bobContext.close();
  }
});
