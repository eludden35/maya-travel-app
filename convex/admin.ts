import { v } from "convex/values";

import { internalMutation, internalQuery } from "./_generated/server";

/**
 * Administrator operations: internal only, so nothing in the app can call
 * them. Run from the Convex dashboard (Functions) or the CLI, e.g.
 *
 *   npx convex run admin:allowlistAdd '{"entry":"@example.com"}'
 *   npx convex run admin:setModerator '{"handle":"founder","isModerator":true}'
 *
 * These replace editing `private.onboarding_allowlist` and
 * `profiles.is_moderator` in the Supabase dashboard.
 */

const ENTRY_SHAPE = /^(\*|@[^@\s]+\.[^@\s]+|[^@\s]+@[^@\s]+\.[^@\s]+)$/;

export const allowlistAdd = internalMutation({
  args: { entry: v.string(), note: v.optional(v.string()) },
  returns: v.string(),
  handler: async (ctx, args) => {
    const entry = args.entry.trim().toLowerCase();
    if (!ENTRY_SHAPE.test(entry)) return "invalid_entry";
    if (args.note !== undefined && args.note.length > 200) return "invalid_note";
    const existing = await ctx.db
      .query("onboardingAllowlist")
      .withIndex("by_entry", (q) => q.eq("entry", entry))
      .first();
    if (existing !== null) return "already_listed";
    await ctx.db.insert("onboardingAllowlist", { entry, note: args.note });
    return "ok";
  },
});

export const allowlistRemove = internalMutation({
  args: { entry: v.string() },
  returns: v.string(),
  handler: async (ctx, args) => {
    const entry = args.entry.trim().toLowerCase();
    const rows = await ctx.db
      .query("onboardingAllowlist")
      .withIndex("by_entry", (q) => q.eq("entry", entry))
      .take(10);
    for (const row of rows) await ctx.db.delete(row._id);
    return rows.length > 0 ? "ok" : "not_listed";
  },
});

export const allowlistList = internalQuery({
  args: {},
  returns: v.array(v.object({ entry: v.string(), note: v.union(v.string(), v.null()) })),
  handler: async (ctx) =>
    (await ctx.db.query("onboardingAllowlist").take(1000)).map((row) => ({
      entry: row.entry,
      note: row.note ?? null,
    })),
});

export const setModerator = internalMutation({
  args: { handle: v.string(), isModerator: v.boolean() },
  returns: v.string(),
  handler: async (ctx, args) => {
    const profile = await ctx.db
      .query("profiles")
      .withIndex("by_handle", (q) => q.eq("handle", args.handle.trim().toLowerCase()))
      .first();
    if (profile === null) return "not_found";
    await ctx.db.patch(profile._id, { isModerator: args.isModerator, updatedAt: Date.now() });
    return "ok";
  },
});
