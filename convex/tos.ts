import { v } from "convex/values";

import { mutation, query } from "./_generated/server";
import { currentUserId } from "./lib/auth";
import { consumeRateLimit } from "./lib/rateLimit";
import { TOS_VERSION_SHAPE } from "./lib/text";
import { recordTosAcceptance } from "./profiles";

/** Whether the caller has accepted `version` of the terms. */
export const hasAccepted = query({
  args: { version: v.string() },
  returns: v.boolean(),
  handler: async (ctx, { version }) => {
    const userId = await currentUserId(ctx);
    if (userId === null) return false;
    const row = await ctx.db
      .query("tosAcceptances")
      .withIndex("by_user_version", (q) => q.eq("userId", userId).eq("version", version))
      .unique();
    return row !== null;
  },
});

/**
 * Record the caller's acceptance of `version` (re-acceptance after a terms
 * update; first acceptance happens in onboarding). Idempotent. `ip` and
 * `userAgent` arrive already masked by the Next.js server.
 */
export const accept = mutation({
  args: {
    version: v.string(),
    ip: v.optional(v.union(v.string(), v.null())),
    userAgent: v.optional(v.union(v.string(), v.null())),
  },
  returns: v.string(),
  handler: async (ctx, { version, ip, userAgent }) => {
    const userId = await currentUserId(ctx);
    if (userId === null) return "unauthorized";
    if (!TOS_VERSION_SHAPE.test(version)) return "invalid_tos_version";
    if ((await consumeRateLimit(ctx, userId, "tos_accept")) > 0) return "rate_limited";
    return (await recordTosAcceptance(ctx, userId, version, ip, userAgent))
      ? "ok"
      : "already_accepted";
  },
});
