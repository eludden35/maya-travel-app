import { v } from "convex/values";

import type { Doc, Id } from "./_generated/dataModel";
import { mutation, query, type MutationCtx, type QueryCtx } from "./_generated/server";
import { currentUserId, profileOf } from "./lib/auth";
import { countFollows } from "./lib/follows";
import { consumeRateLimit } from "./lib/rateLimit";
import {
  charLength,
  HANDLE_SHAPE,
  TOS_VERSION_SHAPE,
  trimSpaces,
} from "./lib/text";
import {
  accountIsAllowlisted,
  emailIsAllowlisted,
  inviteByToken,
  inviteProblem,
  iso,
  joinTripByInvite,
} from "./lib/trips";

export const profileRow = v.object({
  id: v.string(),
  handle: v.string(),
  display_name: v.string(),
  bio: v.union(v.string(), v.null()),
  is_moderator: v.boolean(),
  is_discoverable: v.boolean(),
  created_at: v.string(),
  updated_at: v.string(),
});

export function toProfileRow(profile: Doc<"profiles">) {
  return {
    id: profile.userId as string,
    handle: profile.handle,
    display_name: profile.displayName,
    bio: profile.bio ?? null,
    is_moderator: profile.isModerator,
    is_discoverable: profile.isDiscoverable,
    created_at: iso(profile._creationTime),
    updated_at: iso(profile.updatedAt),
  };
}

/** The caller's profile, or `null` when signed out or not onboarded. */
export const me = query({
  args: {},
  returns: v.union(profileRow, v.null()),
  handler: async (ctx) => {
    const userId = await currentUserId(ctx);
    if (userId === null) return null;
    const profile = await profileOf(ctx, userId);
    return profile ? toProfileRow(profile) : null;
  },
});

/** Who is asking: signed out (`null`), or the user with their address and profile. */
export const viewer = query({
  args: {},
  returns: v.union(
    v.null(),
    v.object({
      userId: v.string(),
      email: v.union(v.string(), v.null()),
      profile: v.union(profileRow, v.null()),
    }),
  ),
  handler: async (ctx) => {
    const userId = await currentUserId(ctx);
    if (userId === null) return null;
    const [user, profile] = await Promise.all([ctx.db.get(userId), profileOf(ctx, userId)]);
    return {
      userId,
      email: user?.email ?? null,
      profile: profile ? toProfileRow(profile) : null,
    };
  },
});

/**
 * Whether the signed-in user may finish onboarding while Jettison is
 * invite-only: their address is allow-listed, or they hold a live invite
 * made by an allow-listed account.
 */
export const canCompleteOnboarding = query({
  args: { inviteToken: v.optional(v.union(v.string(), v.null())) },
  returns: v.boolean(),
  handler: async (ctx, { inviteToken }) => {
    const userId = await currentUserId(ctx);
    if (userId === null) return false;
    return await mayOnboard(ctx, userId, inviteToken ?? null);
  },
});

async function mayOnboard(
  ctx: QueryCtx | MutationCtx,
  userId: Id<"users">,
  inviteToken: string | null,
): Promise<boolean> {
  const user = await ctx.db.get(userId);
  if (await emailIsAllowlisted(ctx, user?.email)) return true;
  const invite = await inviteByToken(ctx, inviteToken);
  return (
    invite !== null &&
    inviteProblem(invite) === null &&
    (await accountIsAllowlisted(ctx, invite.createdBy))
  );
}

/**
 * Create the caller's profile, record their acceptance of the terms and,
 * with a live invite, join its trip: all in one transaction. The checks
 * and their order follow `public.complete_onboarding`.
 */
export const completeOnboarding = mutation({
  args: {
    handle: v.string(),
    displayName: v.string(),
    tosVersion: v.string(),
    ip: v.optional(v.union(v.string(), v.null())),
    userAgent: v.optional(v.union(v.string(), v.null())),
    inviteToken: v.optional(v.union(v.string(), v.null())),
  },
  returns: v.string(),
  handler: async (ctx, args) => {
    const userId = await currentUserId(ctx);
    if (userId === null) return "unauthorized";
    if ((await profileOf(ctx, userId)) !== null) return "already_onboarded";

    let invite = await inviteByToken(ctx, args.inviteToken);
    if (inviteProblem(invite) !== null) invite = null;

    const user = await ctx.db.get(userId);
    if (
      !(await emailIsAllowlisted(ctx, user?.email)) &&
      (invite === null || !(await accountIsAllowlisted(ctx, invite.createdBy)))
    ) {
      return "invite_required";
    }

    const handle = trimSpaces(args.handle).toLowerCase();
    const displayName = trimSpaces(args.displayName);
    if (!HANDLE_SHAPE.test(handle)) return "invalid_handle";
    const nameLength = charLength(displayName);
    if (nameLength < 1 || nameLength > 50) return "invalid_display_name";
    if (!TOS_VERSION_SHAPE.test(args.tosVersion)) return "invalid_tos_version";
    if ((await consumeRateLimit(ctx, userId, "handle_create")) > 0) return "rate_limited";

    const taken = await ctx.db
      .query("profiles")
      .withIndex("by_handle", (q) => q.eq("handle", handle))
      .first();
    if (taken !== null) return "handle_taken";

    const now = Date.now();
    await ctx.db.insert("profiles", {
      userId,
      handle,
      displayName,
      isModerator: false,
      isDiscoverable: true,
      updatedAt: now,
    });
    await recordTosAcceptance(ctx, userId, args.tosVersion, args.ip, args.userAgent);
    if (invite !== null) {
      await joinTripByInvite(ctx, invite, userId);
    }
    return "ok";
  },
});

export async function recordTosAcceptance(
  ctx: MutationCtx,
  userId: Id<"users">,
  version: string,
  ip: string | null | undefined,
  userAgent: string | null | undefined,
): Promise<boolean> {
  const existing = await ctx.db
    .query("tosAcceptances")
    .withIndex("by_user_version", (q) => q.eq("userId", userId).eq("version", version))
    .unique();
  if (existing !== null) return false;
  await ctx.db.insert("tosAcceptances", {
    userId,
    version,
    ip: ip && charLength(ip) <= 64 ? ip : undefined,
    userAgent: userAgent ? userAgent.slice(0, 256) || undefined : undefined,
  });
  return true;
}

/**
 * Someone's profile page. `null` when signed out, when no one has the handle
 * and when that person blocked the caller: all three look the same, so a
 * block is never revealed. The caller's own block shows, so they can undo it.
 */
export const byHandle = query({
  args: { handle: v.string() },
  returns: v.union(
    v.null(),
    v.object({
      id: v.string(),
      handle: v.string(),
      display_name: v.string(),
      bio: v.union(v.string(), v.null()),
      created_at: v.string(),
      followers: v.number(),
      following: v.number(),
      relation: v.object({
        isSelf: v.boolean(),
        isFollowing: v.boolean(),
        followsYou: v.boolean(),
        isBlocking: v.boolean(),
      }),
    }),
  ),
  handler: async (ctx, args) => {
    const viewerId = await currentUserId(ctx);
    if (viewerId === null) return null;
    const profile = await ctx.db
      .query("profiles")
      .withIndex("by_handle", (q) => q.eq("handle", args.handle.toLowerCase()))
      .first();
    if (profile === null) return null;
    const { userId } = profile;

    const blocks = (blockerId: Id<"users">, blockedId: Id<"users">) =>
      ctx.db
        .query("blocks")
        .withIndex("by_blocker_blocked", (q) =>
          q.eq("blockerId", blockerId).eq("blockedId", blockedId),
        )
        .unique();
    const follows = (followerId: Id<"users">, followeeId: Id<"users">) =>
      ctx.db
        .query("follows")
        .withIndex("by_follower_followee", (q) =>
          q.eq("followerId", followerId).eq("followeeId", followeeId),
        )
        .unique();
    if ((await blocks(userId, viewerId)) !== null) return null;

    const [blocking, followed, followsBack, counts] = await Promise.all([
      blocks(viewerId, userId),
      follows(viewerId, userId),
      follows(userId, viewerId),
      countFollows(ctx, userId),
    ]);
    return {
      id: userId as string,
      handle: profile.handle,
      display_name: profile.displayName,
      bio: profile.bio ?? null,
      created_at: iso(profile._creationTime),
      ...counts,
      relation: {
        isSelf: userId === viewerId,
        isFollowing: followed !== null,
        followsYou: followsBack !== null,
        isBlocking: blocking !== null,
      },
    };
  },
});

/**
 * Update the caller's display name, bio or discoverability: the only
 * fields a person can change. Handles never change, and `isModerator` is
 * set only by an administrator.
 */
export const update = mutation({
  args: {
    displayName: v.optional(v.string()),
    bio: v.optional(v.union(v.string(), v.null())),
    isDiscoverable: v.optional(v.boolean()),
  },
  returns: v.string(),
  handler: async (ctx, args) => {
    const userId = await currentUserId(ctx);
    if (userId === null) return "unauthorized";
    const profile = await profileOf(ctx, userId);
    if (profile === null) return "unauthorized";

    const patch: Partial<Pick<Doc<"profiles">, "displayName" | "bio" | "isDiscoverable">> = {};
    if (args.displayName !== undefined) {
      const displayName = args.displayName.trim();
      const length = charLength(displayName);
      if (length < 1 || length > 50) return "invalid_display_name";
      patch.displayName = displayName;
    }
    if (args.bio !== undefined) {
      const bio = args.bio === null ? "" : args.bio.trim();
      if (charLength(bio) > 500) return "invalid_bio";
      patch.bio = bio.length === 0 ? undefined : bio;
    }
    if (args.isDiscoverable !== undefined) {
      patch.isDiscoverable = args.isDiscoverable;
    }
    if (Object.keys(patch).length > 0) {
      await ctx.db.patch(profile._id, { ...patch, updatedAt: Date.now() });
    }
    return "ok";
  },
});

/**
 * Up to `limit` other discoverable profiles, newest first, with whether the
 * caller follows each. Leaves out the caller, `excludeIds` (the caller's
 * blocks) and anyone who blocked the caller.
 */
export const listDiscoverable = query({
  args: { limit: v.number(), excludeIds: v.optional(v.array(v.string())) },
  returns: v.array(
    v.object({
      id: v.string(),
      handle: v.string(),
      display_name: v.string(),
      bio: v.union(v.string(), v.null()),
      isFollowing: v.boolean(),
    }),
  ),
  handler: async (ctx, { limit, excludeIds }) => {
    const viewerId = await currentUserId(ctx);
    if (viewerId === null) return [];
    const excluded = new Set<string>([viewerId, ...(excludeIds ?? [])]);
    const wanted = Math.min(Math.max(Math.trunc(limit), 1), 50);

    const result = [];
    let scanned = 0;
    for await (const profile of ctx.db
      .query("profiles")
      .withIndex("by_discoverable", (q) => q.eq("isDiscoverable", true))
      .order("desc")) {
      if (++scanned > 500 || result.length >= wanted) break;
      if (excluded.has(profile.userId)) continue;
      const blockedMe = await ctx.db
        .query("blocks")
        .withIndex("by_blocker_blocked", (q) =>
          q.eq("blockerId", profile.userId).eq("blockedId", viewerId),
        )
        .unique();
      if (blockedMe !== null) continue;
      const follow = await ctx.db
        .query("follows")
        .withIndex("by_follower_followee", (q) =>
          q.eq("followerId", viewerId).eq("followeeId", profile.userId),
        )
        .unique();
      result.push({
        id: profile.userId as string,
        handle: profile.handle,
        display_name: profile.displayName,
        bio: profile.bio ?? null,
        isFollowing: follow !== null,
      });
    }
    return result;
  },
});
