import { v } from "convex/values";

import type { Id } from "./_generated/dataModel";
import { mutation, query, type MutationCtx } from "./_generated/server";
import { currentUserId, profileOf } from "./lib/auth";
import { blockedEitherWay, normalizeId } from "./lib/trips";

/**
 * Follows, blocks and mutes. A follow is public; a block is visible only to
 * the blocker and removes follows both ways; a mute only affects the
 * muter's own reads.
 */

/** Both people have profiles. `null` when they do, else the error. */
async function bothOnboarded(
  ctx: MutationCtx,
  a: Id<"users">,
  b: Id<"users">,
): Promise<"profile_not_found" | null> {
  const [pa, pb] = await Promise.all([profileOf(ctx, a), profileOf(ctx, b)]);
  return pa && pb ? null : "profile_not_found";
}

export const follow = mutation({
  args: { profileId: v.string() },
  returns: v.string(),
  handler: async (ctx, args) => {
    const userId = await currentUserId(ctx);
    if (userId === null) return "unauthorized";
    if (args.profileId === userId) return "cannot_self_follow";
    const followeeId = normalizeId(ctx, "users", args.profileId);
    if (followeeId === null) return "profile_not_found";
    const missing = await bothOnboarded(ctx, userId, followeeId);
    if (missing) return missing;
    if (await blockedEitherWay(ctx, userId, followeeId)) return "unavailable";
    const existing = await ctx.db
      .query("follows")
      .withIndex("by_follower_followee", (q) =>
        q.eq("followerId", userId).eq("followeeId", followeeId),
      )
      .unique();
    if (existing !== null) return "already_following";
    await ctx.db.insert("follows", { followerId: userId, followeeId });
    return "ok";
  },
});

export const unfollow = mutation({
  args: { profileId: v.string() },
  returns: v.string(),
  handler: async (ctx, args) => {
    const userId = await currentUserId(ctx);
    if (userId === null) return "unauthorized";
    const followeeId = normalizeId(ctx, "users", args.profileId);
    if (followeeId !== null) {
      const edge = await ctx.db
        .query("follows")
        .withIndex("by_follower_followee", (q) =>
          q.eq("followerId", userId).eq("followeeId", followeeId),
        )
        .unique();
      if (edge !== null) await ctx.db.delete(edge._id);
    }
    return "ok";
  },
});

export const isFollowing = query({
  args: { followerId: v.string(), followeeId: v.string() },
  returns: v.boolean(),
  handler: async (ctx, args) => {
    const followerId = normalizeId(ctx, "users", args.followerId);
    const followeeId = normalizeId(ctx, "users", args.followeeId);
    if (followerId === null || followeeId === null) return false;
    const edge = await ctx.db
      .query("follows")
      .withIndex("by_follower_followee", (q) =>
        q.eq("followerId", followerId).eq("followeeId", followeeId),
      )
      .unique();
    return edge !== null;
  },
});

export const followCounts = query({
  args: { profileId: v.string() },
  returns: v.object({ followers: v.number(), following: v.number() }),
  handler: async (ctx, args) => {
    const profileId = normalizeId(ctx, "users", args.profileId);
    if (profileId === null) return { followers: 0, following: 0 };
    const [followers, following] = await Promise.all([
      ctx.db
        .query("follows")
        .withIndex("by_followee", (q) => q.eq("followeeId", profileId))
        .take(8000),
      ctx.db
        .query("follows")
        .withIndex("by_follower_followee", (q) => q.eq("followerId", profileId))
        .take(8000),
    ]);
    return { followers: followers.length, following: following.length };
  },
});

export const block = mutation({
  args: { profileId: v.string() },
  returns: v.string(),
  handler: async (ctx, args) => {
    const userId = await currentUserId(ctx);
    if (userId === null) return "unauthorized";
    if (args.profileId === userId) return "cannot_self_block";
    const blockedId = normalizeId(ctx, "users", args.profileId);
    if (blockedId === null) return "profile_not_found";
    const missing = await bothOnboarded(ctx, userId, blockedId);
    if (missing) return missing;
    const existing = await ctx.db
      .query("blocks")
      .withIndex("by_blocker_blocked", (q) =>
        q.eq("blockerId", userId).eq("blockedId", blockedId),
      )
      .unique();
    if (existing !== null) return "already_blocking";
    await ctx.db.insert("blocks", { blockerId: userId, blockedId });
    // A block ends any follow, either way.
    for (const [followerId, followeeId] of [
      [userId, blockedId],
      [blockedId, userId],
    ] as const) {
      const edge = await ctx.db
        .query("follows")
        .withIndex("by_follower_followee", (q) =>
          q.eq("followerId", followerId).eq("followeeId", followeeId),
        )
        .unique();
      if (edge !== null) await ctx.db.delete(edge._id);
    }
    return "ok";
  },
});

export const unblock = mutation({
  args: { profileId: v.string() },
  returns: v.string(),
  handler: async (ctx, args) => {
    const userId = await currentUserId(ctx);
    if (userId === null) return "unauthorized";
    const blockedId = normalizeId(ctx, "users", args.profileId);
    if (blockedId !== null) {
      const row = await ctx.db
        .query("blocks")
        .withIndex("by_blocker_blocked", (q) =>
          q.eq("blockerId", userId).eq("blockedId", blockedId),
        )
        .unique();
      if (row !== null) await ctx.db.delete(row._id);
    }
    return "ok";
  },
});

export const mute = mutation({
  args: { profileId: v.string() },
  returns: v.string(),
  handler: async (ctx, args) => {
    const userId = await currentUserId(ctx);
    if (userId === null) return "unauthorized";
    if (args.profileId === userId) return "cannot_self_mute";
    const mutedId = normalizeId(ctx, "users", args.profileId);
    if (mutedId === null) return "profile_not_found";
    const missing = await bothOnboarded(ctx, userId, mutedId);
    if (missing) return missing;
    const existing = await ctx.db
      .query("mutes")
      .withIndex("by_muter_muted", (q) => q.eq("muterId", userId).eq("mutedId", mutedId))
      .unique();
    if (existing !== null) return "already_muting";
    await ctx.db.insert("mutes", { muterId: userId, mutedId });
    return "ok";
  },
});

export const unmute = mutation({
  args: { profileId: v.string() },
  returns: v.string(),
  handler: async (ctx, args) => {
    const userId = await currentUserId(ctx);
    if (userId === null) return "unauthorized";
    const mutedId = normalizeId(ctx, "users", args.profileId);
    if (mutedId !== null) {
      const row = await ctx.db
        .query("mutes")
        .withIndex("by_muter_muted", (q) => q.eq("muterId", userId).eq("mutedId", mutedId))
        .unique();
      if (row !== null) await ctx.db.delete(row._id);
    }
    return "ok";
  },
});

/** Whether the caller blocks `profileId`. */
export const isBlocking = query({
  args: { profileId: v.string() },
  returns: v.boolean(),
  handler: async (ctx, args) => {
    const userId = await currentUserId(ctx);
    const otherId = normalizeId(ctx, "users", args.profileId);
    if (userId === null || otherId === null) return false;
    const row = await ctx.db
      .query("blocks")
      .withIndex("by_blocker_blocked", (q) => q.eq("blockerId", userId).eq("blockedId", otherId))
      .unique();
    return row !== null;
  },
});

/** Everyone the caller blocks. Only the blocker can read their blocks. */
export const myBlockedIds = query({
  args: {},
  returns: v.array(v.string()),
  handler: async (ctx) => {
    const userId = await currentUserId(ctx);
    if (userId === null) return [];
    const rows = await ctx.db
      .query("blocks")
      .withIndex("by_blocker_blocked", (q) => q.eq("blockerId", userId))
      .take(5000);
    return rows.map((row) => row.blockedId as string);
  },
});
