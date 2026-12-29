import { defineSchema, defineTable } from "convex/server";
import { v } from "convex/values";

/**
 * State of the email-code sign-in method.
 *
 * - `challenges`: at most one live code per address. Only a SHA-256 of the
 *   code is stored. A code lasts CODE_TTL_MS and allows MAX_ATTEMPTS wrong
 *   guesses before it is burned.
 * - `owners`: which app user verified which address. The address is the
 *   identity: the first verified sign-in for an address creates the user.
 * - `sends`: per-address send counter, fixed window, so nobody can flood an
 *   inbox or farm codes.
 */
export default defineSchema({
  challenges: defineTable({
    email: v.string(),
    codeHash: v.string(),
    expiresAt: v.number(),
    attempts: v.number(),
  }).index("by_email", ["email"]),

  owners: defineTable({
    email: v.string(),
    userId: v.string(),
  })
    .index("by_email", ["email"])
    .index("by_user", ["userId"]),

  sends: defineTable({
    email: v.string(),
    windowStart: v.number(),
    count: v.number(),
  }).index("by_email_window", ["email", "windowStart"]),

  /** One row a day (UTC): codes sent in all, and to addresses new to us. */
  dailySends: defineTable({
    dayStart: v.number(),
    total: v.number(),
    toNew: v.number(),
  }).index("by_day", ["dayStart"]),
});
