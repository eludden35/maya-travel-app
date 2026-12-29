import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

import { tripPath } from "./support/convex";
import { signIn } from "./support/sign-in";

// WCAG 2.2 A and AA, as far as a machine can tell, on every kind of screen.
const TAGS = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"];

const AMALFI = tripPath("Amalfi coast reunion");
const SCREENS = [
  "/",
  "/explore",
  "/trips",
  "/trips/new",
  `${AMALFI}?tab=plan`,
  `${AMALFI}?tab=itinerary`,
  `${AMALFI}?tab=posts`,
  `${AMALFI}?tab=money`,
  `${AMALFI}?tab=members`,
  `${AMALFI}/expenses/new`,
  `${AMALFI}/pay`,
  `${AMALFI}/edit`,
  tripPath("Joshua Tree climbing"),
  `/compose?trip=${AMALFI.split("/").pop()}`,
  "/saved",
  "/search?q=bob",
  "/messages",
  "/messages/new",
  "/messages/bob",
  "/notifications",
  "/profile/bob",
  "/settings/profile",
  "/settings/account",
];

test("screens have no accessibility problems a machine can find, and fit the screen", async ({ page }) => {
  test.setTimeout(240_000);
  const problems: string[] = [];
  const check = async (path: string) => {
    await page.goto(path);
    await page.waitForLoadState("networkidle");
    const sideways = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    if (sideways > 0) problems.push(`${path}: scrolls sideways by ${sideways}px`);
    // Third-party map controls are MapLibre's own.
    const { violations } = await new AxeBuilder({ page }).withTags(TAGS).exclude(".maplibregl-map").analyze();
    for (const v of violations) {
      problems.push(`${path}: ${v.id}: ${v.nodes.slice(0, 3).map((n) => n.html.slice(0, 160)).join(" | ")}`);
    }
  };
  for (const path of ["/", "/auth/sign-in", "/legal/terms", "/goodbye"]) await check(path);
  await signIn(page, "alice@example.com");
  await expect(page.getByRole("heading", { name: /^Hello, / })).toBeVisible();
  for (const path of SCREENS) await check(path);
  expect(problems).toEqual([]);
});
