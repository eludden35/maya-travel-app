import { v } from "convex/values";

import type { Doc, Id } from "./_generated/dataModel";
import { mutation, query, type QueryCtx } from "./_generated/server";
import { currentUserId } from "./lib/auth";
import { claimImage } from "./lib/media";
import { hiddenPeople } from "./lib/people";
import { canSeePost, deletePost, postRow, toPostRow } from "./lib/posts";
import { consumeRateLimit } from "./lib/rateLimit";
import { fileReport, refreshHidden } from "./lib/reports";
import { charLength, cleanMultilineText, hasControlChars, isValidMultilineText, trimLine } from "./lib/text";
import { isTripMember, normalizeId } from "./lib/trips";
import { postAudience } from "./schema";

/**
 * Posts: trip notes and photo postcards, one table (ADR 0004). Who may read
 * one is decided in one place, `canSeePost` (convex/lib/posts.ts).
 */

const MAX_PHOTOS = 10;
const CAPTION_MAX = 220;
const NOTE_MAX = 2000;
const ALT_MAX = 250;

/**
 * A trip's posts, newest first: all of them for its members, and on a public
 * trip the ones shared more widely for anyone signed in.
 */
export const tripPosts = query({
  args: {
    tripId: v.string(),
    before: v.optional(v.union(v.string(), v.null())),
    limit: v.optional(v.number()),
  },
  returns: v.array(postRow),
  handler: async (ctx, args) => {
    const userId = await currentUserId(ctx);
    const tripId = normalizeId(ctx, "trips", args.tripId);
    if (userId === null || tripId === null) return [];
    const open = (await ctx.db.get(tripId))?.visibility === "public";
    if (!open && !(await isTripMember(ctx, tripId, userId))) return [];
    const limit = clamp(args.limit ?? 50, 100);

    let before = Infinity;
    if (args.before) {
      const beforeId = normalizeId(ctx, "tripPosts", args.before);
      const cursor = beforeId ? await ctx.db.get(beforeId) : null;
      if (cursor === null || cursor.tripId !== tripId) return [];
      before = cursor._creationTime;
    }
    const rows = [];
    let scanned = 0;
    for await (const post of ctx.db
      .query("tripPosts")
      .withIndex("by_trip", (q) => q.eq("tripId", tripId).lt("_creationTime", before))
      .order("desc")) {
      if (rows.length >= limit || ++scanned > 500) break;
      if (!(await canSeePost(ctx, post, userId))) continue;
      const row = await toPostRow(ctx, post, userId);
      if (row) rows.push(row);
    }
    return rows;
  },
});

const FEED_TRIPS = 100;
const FEED_FOLLOWS = 200;

/**
 * The caller's feed, newest first: posts from their trips and from people
 * they follow, without anyone blocked (either way) or muted. `next` is the
 * cursor for the page after, or `null` at the end; a page can be short, or
 * empty, and still have a next one.
 */
export const feed = query({
  args: { before: v.optional(v.union(v.number(), v.null())), limit: v.optional(v.number()) },
  returns: v.object({ posts: v.array(postRow), next: v.union(v.number(), v.null()) }),
  handler: async (ctx, args) => {
    const userId = await currentUserId(ctx);
    if (userId === null) return { posts: [], next: null };
    const limit = clamp(args.limit ?? 15, 50);
    const before = args.before ?? Infinity;

    const [memberships, following, hidden] = await Promise.all([
      ctx.db
        .query("tripMembers")
        .withIndex("by_user", (q) => q.eq("userId", userId))
        .order("desc")
        .take(FEED_TRIPS),
      ctx.db
        .query("follows")
        .withIndex("by_follower_followee", (q) => q.eq("followerId", userId))
        .take(FEED_FOLLOWS),
      hiddenPeople(ctx, userId),
    ]);
    const sources = await Promise.all([
      ...memberships.map((m) =>
        ctx.db
          .query("tripPosts")
          .withIndex("by_trip", (q) => q.eq("tripId", m.tripId).lt("_creationTime", before))
          .order("desc")
          .take(limit),
      ),
      ...following.map((f) => byAuthorBefore(ctx, f.followeeId, before).take(limit)),
      byAuthorBefore(ctx, userId, before).take(limit),
    ]);
    // Past the oldest row of a source cut off at `limit`, rows may be missing.
    const horizon = Math.max(
      0,
      ...sources.filter((s) => s.length === limit).map((s) => s.at(-1)!._creationTime),
    );
    const candidates = new Map<Id<"tripPosts">, Doc<"tripPosts">>();
    for (const post of sources.flat()) {
      if (post._creationTime >= horizon && !hidden.has(post.authorId)) candidates.set(post._id, post);
    }
    const posts = [];
    for (const post of [...candidates.values()].sort((a, b) => b._creationTime - a._creationTime)) {
      if (!(await canSeePost(ctx, post, userId))) continue;
      const row = await toPostRow(ctx, post, userId);
      if (row === null) continue;
      posts.push(row);
      if (posts.length === limit) return { posts, next: post._creationTime };
    }
    return { posts, next: horizon > 0 ? horizon : null };
  },
});

function byAuthorBefore(ctx: QueryCtx, authorId: Id<"users">, before: number) {
  return ctx.db
    .query("tripPosts")
    .withIndex("by_author", (q) => q.eq("authorId", authorId).lt("_creationTime", before))
    .order("desc");
}

/** Someone's posts, as far as the caller may see them (at most 24). */
export const byAuthor = query({
  args: { profileId: v.string() },
  returns: v.array(postRow),
  handler: async (ctx, args) => {
    const viewerId = await currentUserId(ctx);
    const authorId = normalizeId(ctx, "users", args.profileId);
    if (viewerId === null || authorId === null) return [];
    if (viewerId !== authorId && (await hiddenPeople(ctx, viewerId)).has(authorId)) return [];
    const rows = [];
    for (const post of await byAuthorBefore(ctx, authorId, Infinity).take(200)) {
      if (rows.length >= 24) break;
      if (!(await canSeePost(ctx, post, viewerId))) continue;
      const row = await toPostRow(ctx, post, viewerId);
      if (row) rows.push(row);
    }
    return rows;
  },
});

/** Posts the caller saved, latest save first, that they may still see. */
export const saved = query({
  args: {},
  returns: v.array(postRow),
  handler: async (ctx) => {
    const userId = await currentUserId(ctx);
    if (userId === null) return [];
    const saves = await ctx.db
      .query("reactions")
      .withIndex("by_user_kind", (q) => q.eq("userId", userId).eq("kind", "save"))
      .order("desc")
      .take(60);
    const rows = [];
    for (const { postId } of saves) {
      const post = await ctx.db.get(postId);
      if (post === null || !(await canSeePost(ctx, post, userId))) continue;
      const row = await toPostRow(ctx, post, userId);
      if (row) rows.push(row);
    }
    return rows;
  },
});

/** One post, or `null` when it doesn't exist or the caller may not see it. */
export const get = query({
  args: { postId: v.string() },
  returns: v.union(postRow, v.null()),
  handler: async (ctx, args) => {
    const userId = await currentUserId(ctx);
    const postId = normalizeId(ctx, "tripPosts", args.postId);
    const post = postId ? await ctx.db.get(postId) : null;
    if (userId === null || post === null || !(await canSeePost(ctx, post, userId))) return null;
    return await toPostRow(ctx, post, userId);
  },
});

/**
 * Post in a trip the caller belongs to: a note (text, up to 2,000
 * characters) or, with photos, a postcard (a caption of up to 220). Only a
 * public trip can have public posts.
 */
export const create = mutation({
  args: {
    tripId: v.string(),
    body: v.string(),
    audience: v.optional(postAudience),
    photos: v.optional(v.array(v.object({ imageId: v.string(), alt: v.string() }))),
    momentId: v.optional(v.union(v.string(), v.null())),
  },
  returns: v.object({ status: v.string(), postId: v.union(v.string(), v.null()) }),
  handler: async (ctx, args) => {
    const fail = (status: string) => ({ status, postId: null });
    const userId = await currentUserId(ctx);
    if (userId === null) return fail("unauthorized");
    const tripId = normalizeId(ctx, "trips", args.tripId);
    if (tripId === null || !(await isTripMember(ctx, tripId, userId))) return fail("not_found");
    const photos = args.photos ?? [];
    const body = cleanMultilineText(args.body);
    if (!isValidMultilineText(body, photos.length > 0 ? CAPTION_MAX : NOTE_MAX)) {
      return fail("invalid_body");
    }
    if (photos.length > MAX_PHOTOS) return fail("too_many_photos");
    const alts = photos.map((photo) => trimLine(photo.alt));
    if (alts.some((alt) => charLength(alt) > ALT_MAX || hasControlChars(alt))) return fail("invalid_alt");
    const audience = args.audience ?? "trip";
    if (audience === "public" && (await ctx.db.get(tripId))?.visibility !== "public") {
      return fail("trip_not_public");
    }
    let momentId: Id<"tripMoments"> | undefined;
    if (args.momentId) {
      const id = normalizeId(ctx, "tripMoments", args.momentId);
      const moment = id ? await ctx.db.get(id) : null;
      if (moment?.tripId !== tripId) return fail("invalid_moment");
      momentId = moment._id;
    }
    if ((await consumeRateLimit(ctx, userId, "post")) > 0) return fail("rate_limited");
    if ((await consumeRateLimit(ctx, userId, "post_daily")) > 0) return fail("rate_limited");

    const claimed = [];
    for (const [i, photo] of photos.entries()) {
      const imageId = await claimImage(ctx, userId, photo.imageId, "post");
      if (imageId === null) {
        // Nothing half-made: give back the ones already claimed.
        for (const { imageId: id } of claimed) await ctx.db.patch(id, { attached: false });
        return fail("invalid_photo");
      }
      claimed.push({ imageId, alt: alts[i]! });
    }
    const postId = await ctx.db.insert("tripPosts", {
      tripId,
      authorId: userId,
      body,
      audience,
      photos: claimed.length > 0 ? claimed : undefined,
      momentId,
    });
    return { status: "ok", postId };
  },
});

/** Only the author deletes a post. Reports on it keep the reported text. */
export const remove = mutation({
  args: { postId: v.string() },
  returns: v.string(),
  handler: async (ctx, args) => {
    const userId = await currentUserId(ctx);
    if (userId === null) return "unauthorized";
    const postId = normalizeId(ctx, "tripPosts", args.postId);
    const post = postId ? await ctx.db.get(postId) : null;
    if (post === null || !(await canSeePost(ctx, post, userId))) return "not_found";
    if (post.authorId !== userId) return "forbidden";
    await deletePost(ctx, post);
    return "ok";
  },
});

export const report = mutation({
  args: { postId: v.string(), reason: v.string(), note: v.optional(v.union(v.string(), v.null())) },
  returns: v.string(),
  handler: async (ctx, args) => {
    const userId = await currentUserId(ctx);
    if (userId === null) return "unauthorized";
    const postId = normalizeId(ctx, "tripPosts", args.postId);
    const post = postId ? await ctx.db.get(postId) : null;
    if (post === null) return "not_found";
    if (post.authorId === userId) return "own_post";
    if (!(await canSeePost(ctx, post, userId))) return "not_found";
    const status = await fileReport(
      ctx,
      userId,
      {
        targetType: "trip_post",
        targetId: post._id,
        tripId: post.tripId,
        authorId: post.authorId,
        text: post.body,
      },
      args.reason,
      args.note,
    );
    if (status === "ok") await refreshHidden(ctx, "trip_post", post._id);
    return status;
  },
});

function clamp(limit: number, max: number): number {
  return Math.min(Math.max(Math.trunc(limit), 1), max);
}
