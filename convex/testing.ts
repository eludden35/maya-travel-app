import { v } from "convex/values";

import { components } from "./_generated/api";
import type { TableNames } from "./_generated/dataModel";
import { env, internalMutation, internalQuery } from "./_generated/server";

/**
 * End-to-end test hooks, used by e2e/support through `npx convex run`.
 * Internal functions: only the deployment's admin key can call them, never
 * a browser. They also refuse to work unless the deployment sets
 * E2E_TESTING=1, which only local and CI deployments do.
 */

function assertTestDeployment() {
  if (env.E2E_TESTING !== "1") {
    throw new Error("testing functions are disabled: set E2E_TESTING=1 on a local or CI deployment");
  }
}

/**
 * A fresh sign-in code for `email` (it replaces any code already sent). Clears
 * the address's send counter first: the suite signs the same seeded people in
 * more often than the limit of 5 codes in 15 minutes allows.
 */
export const issueSignInCode = internalMutation({
  args: { email: v.string() },
  returns: v.string(),
  handler: async (ctx, { email }) => {
    assertTestDeployment();
    await ctx.runMutation(components.emailCode.challenges.forgetSends, { email });
    const started = await ctx.runMutation(components.emailCode.challenges.start, { email });
    if (!started.ok) throw new Error(`could not issue a code: ${started.error}`);
    return started.code;
  },
});

/** The id of the seeded trip called `name`. */
export const tripIdByName = internalQuery({
  args: { name: v.string() },
  returns: v.union(v.string(), v.null()),
  handler: async (ctx, { name }) => {
    assertTestDeployment();
    for await (const trip of ctx.db.query("trips")) {
      if (trip.name === name) return trip._id;
    }
    return null;
  },
});

const APP_TABLES: TableNames[] = [
  "users",
  "profiles",
  "follows",
  "blocks",
  "mutes",
  "rateLimitCounters",
  "tosAcceptances",
  "onboardingAllowlist",
  "trips",
  "tripMembers",
  "expenses",
  "expenseShares",
  "settlements",
  "tripInvites",
  "tripMoments",
  "joinRequests",
  "geoPlaces",
  "geoSearches",
  "tripPosts",
  "comments",
  "notifications",
  "conversations",
  "conversationMembers",
  "messages",
  "reactions",
  "reports",
  "images",
];

/**
 * Empty the app's tables and the email-code state, so `seed:run` can start
 * over before an e2e run. Leftover Convex Auth sessions point at users that
 * no longer exist and sign nobody in.
 */
export const reset = internalMutation({
  args: {},
  returns: v.null(),
  handler: async (ctx) => {
    assertTestDeployment();
    for (const table of APP_TABLES) {
      for (const row of await ctx.db.query(table).take(4000)) {
        await ctx.db.delete(row._id);
      }
    }
    await ctx.runMutation(components.emailCode.challenges.reset, {});
    return null;
  },
});
