import { v } from "convex/values";

import type { Id } from "./_generated/dataModel";
import { mutation, query, type MutationCtx, type QueryCtx } from "./_generated/server";
import { currentUserId, profileOf } from "./lib/auth";
import { imageUrl } from "./lib/media";
import { notify } from "./lib/notify";
import { consumeRateLimit } from "./lib/rateLimit";
import { cleanMultilineText, isValidMultilineText } from "./lib/text";
import { blockedWithTrip, isTripMember, iso, normalizeId } from "./lib/trips";

/**
 * Asking to join a public trip. The organizer accepts or declines; a member
 * sees the trip's people, plan and money, so nobody gets in without that
 * yes. A declined person can ask again after a week, and isn't alerted.
 */

const ASK_AGAIN_MS = 7 * 86_400_000;

async function latestRequest(
  ctx: QueryCtx | MutationCtx,
  tripId: Id<"trips">,
  userId: Id<"users">,
) {
  return await ctx.db
    .query("joinRequests")
    .withIndex("by_trip_user", (q) => q.eq("tripId", tripId).eq("userId", userId))
    .order("desc")
    .first();
}

/** Where the caller stands with a trip they're not on. */
export const mine = query({
  args: { tripId: v.string() },
  returns: v.union(v.literal("none"), v.literal("open"), v.literal("declined"), v.literal("closed")),
  handler: async (ctx, args) => {
    const userId = await currentUserId(ctx);
    const tripId = normalizeId(ctx, "trips", args.tripId);
    const trip = tripId ? await ctx.db.get(tripId) : null;
    if (
      userId === null ||
      trip === null ||
      trip.visibility !== "public" ||
      (await isTripMember(ctx, trip._id, userId)) ||
      (await blockedWithTrip(ctx, trip._id, userId))
    ) {
      return "closed";
    }
    const latest = await latestRequest(ctx, trip._id, userId);
    if (latest?.status === "open") return "open";
    if (latest?.status === "declined" && (latest.decidedAt ?? 0) > Date.now() - ASK_AGAIN_MS) {
      return "declined";
    }
    return "none";
  },
});

export const ask = mutation({
  args: { tripId: v.string(), note: v.optional(v.union(v.string(), v.null())) },
  returns: v.string(),
  handler: async (ctx, args) => {
    const userId = await currentUserId(ctx);
    if (userId === null || (await profileOf(ctx, userId)) === null) return "unauthorized";
    const tripId = normalizeId(ctx, "trips", args.tripId);
    const trip = tripId ? await ctx.db.get(tripId) : null;
    // A block looks like a trip that isn't there.
    if (trip === null || trip.visibility !== "public" || (await blockedWithTrip(ctx, trip._id, userId))) {
      return "not_found";
    }
    if (await isTripMember(ctx, trip._id, userId)) return "already_member";
    const latest = await latestRequest(ctx, trip._id, userId);
    if (latest?.status === "open") return "already_asked";
    if (latest?.status === "declined" && (latest.decidedAt ?? 0) > Date.now() - ASK_AGAIN_MS) {
      return "declined";
    }
    const note = cleanMultilineText(args.note);
    if (note && !isValidMultilineText(note, 300)) return "invalid_note";
    if ((await consumeRateLimit(ctx, userId, "join_request")) > 0) return "rate_limited";
    await ctx.db.insert("joinRequests", {
      tripId: trip._id,
      userId,
      note: note || undefined,
      status: "open",
    });
    await notify(ctx, { userId: trip.organizerId, kind: "join_request", actorId: userId, tripId: trip._id });
    return "ok";
  },
});

/** Take back an open request. */
export const withdraw = mutation({
  args: { tripId: v.string() },
  returns: v.string(),
  handler: async (ctx, args) => {
    const userId = await currentUserId(ctx);
    if (userId === null) return "unauthorized";
    const tripId = normalizeId(ctx, "trips", args.tripId);
    const latest = tripId ? await latestRequest(ctx, tripId, userId) : null;
    if (latest?.status === "open") await ctx.db.delete(latest._id);
    return "ok";
  },
});

/** Open requests, oldest first. The organizer's alone. */
export const list = query({
  args: { tripId: v.string() },
  returns: v.array(
    v.object({
      id: v.string(),
      profile_id: v.string(),
      handle: v.string(),
      display_name: v.string(),
      avatar_url: v.union(v.string(), v.null()),
      note: v.union(v.string(), v.null()),
      created_at: v.string(),
    }),
  ),
  handler: async (ctx, args) => {
    const userId = await currentUserId(ctx);
    const tripId = normalizeId(ctx, "trips", args.tripId);
    const trip = tripId ? await ctx.db.get(tripId) : null;
    if (userId === null || trip === null || trip.organizerId !== userId) return [];
    const rows = [];
    for (const request of await ctx.db
      .query("joinRequests")
      .withIndex("by_trip_status", (q) => q.eq("tripId", trip._id).eq("status", "open"))
      .take(100)) {
      const profile = await profileOf(ctx, request.userId);
      if (profile === null || (await blockedWithTrip(ctx, trip._id, request.userId))) continue;
      rows.push({
        id: request._id as string,
        profile_id: request.userId as string,
        handle: profile.handle,
        display_name: profile.displayName,
        avatar_url: await imageUrl(ctx, profile.avatarImageId),
        note: request.note ?? null,
        created_at: iso(request._creationTime),
      });
    }
    return rows;
  },
});

/** The organizer's answer. Accepting puts them on the trip. */
export const decide = mutation({
  args: { requestId: v.string(), accept: v.boolean() },
  returns: v.string(),
  handler: async (ctx, args) => {
    const userId = await currentUserId(ctx);
    if (userId === null) return "unauthorized";
    const requestId = normalizeId(ctx, "joinRequests", args.requestId);
    const request = requestId ? await ctx.db.get(requestId) : null;
    const trip = request ? await ctx.db.get(request.tripId) : null;
    if (request === null || trip === null || trip.organizerId !== userId) return "not_found";
    if (request.status !== "open") return "already_decided";
    if (args.accept && (await blockedWithTrip(ctx, trip._id, request.userId))) return "not_found";
    if ((await consumeRateLimit(ctx, userId, "trip_write")) > 0) return "rate_limited";
    await ctx.db.patch(request._id, {
      status: args.accept ? "accepted" : "declined",
      decidedAt: Date.now(),
    });
    if (args.accept && !(await isTripMember(ctx, trip._id, request.userId))) {
      await ctx.db.insert("tripMembers", {
        tripId: trip._id,
        userId: request.userId,
        role: "member",
        joinedAt: Date.now(),
      });
      await notify(ctx, { userId: request.userId, kind: "join_accepted", actorId: userId, tripId: trip._id });
    }
    return "ok";
  },
});
