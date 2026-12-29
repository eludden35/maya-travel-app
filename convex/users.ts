import { v } from "convex/values";

import { components } from "./_generated/api";
import { internalMutation } from "./_generated/server";

/**
 * Convex Auth calls this the first time an address signs in. The row starts
 * with the verified address only; the public profile comes later, from
 * onboarding (`profiles.completeOnboarding`).
 */
export const createUser = internalMutation({
  args: {
    method: v.object({
      name: v.literal("emailCode"),
      profile: v.object({ email: v.string() }),
    }),
  },
  returns: v.id("users"),
  handler: async (ctx, { method }) => {
    return await ctx.db.insert("users", { email: method.profile.email.toLowerCase() });
  },
});

/** Hourly sweep of expired sign-in codes and old rate-limit counters. */
export const sweep = internalMutation({
  args: {},
  returns: v.null(),
  handler: async (ctx) => {
    await ctx.runMutation(components.emailCode.challenges.cleanup, {});
    const dayAgo = Date.now() - 2 * 86_400_000;
    for (const counter of await ctx.db
      .query("rateLimitCounters")
      .withIndex("by_window", (q) => q.lt("windowStart", dayAgo))
      .take(1000)) {
      await ctx.db.delete(counter._id);
    }
    return null;
  },
});

const ALERTS_KEPT_FOR_MS = 90 * 86_400_000;

/** Alerts older than 90 days go, read or not. */
export const sweepAlerts = internalMutation({
  args: {},
  returns: v.number(),
  handler: async (ctx) => {
    const old = await ctx.db
      .query("notifications")
      .withIndex("by_updated", (q) => q.lt("updatedAt", Date.now() - ALERTS_KEPT_FOR_MS))
      .take(1000);
    for (const alert of old) await ctx.db.delete(alert._id);
    return old.length;
  },
});
