import { v } from "convex/values";

import { mutation, query } from "./_generated/server";
import { currentUserId, profileOf } from "./lib/auth";
import { consumeRateLimit } from "./lib/rateLimit";
import {
  accountIsAllowlisted,
  blockedWithTrip,
  inviteByToken,
  inviteProblem,
  isTripMember,
  iso,
  joinTripByInvite,
  normalizeId,
  tripMemberRows,
} from "./lib/trips";

/**
 * Trip invite links. A link is a 22-character random token; a trip has at
 * most one unrevoked link, which expires (1-30 days) and has a use cap
 * (1-50). Only the organizer sees or manages links.
 */

const DAY_MS = 86_400_000;
const BASE64URL = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_";

/** 16 random bytes, base64url without padding: 22 characters. */
function newInviteToken(): string {
  const bytes = new Uint8Array(16);
  crypto.getRandomValues(bytes);
  let bits = 0;
  let value = 0;
  let out = "";
  for (const byte of bytes) {
    value = (value << 8) | byte;
    bits += 8;
    while (bits >= 6) {
      out += BASE64URL[(value >> (bits - 6)) & 63];
      bits -= 6;
    }
  }
  if (bits > 0) out += BASE64URL[(value << (6 - bits)) & 63];
  return out;
}

export const newest = query({
  args: { tripId: v.string() },
  returns: v.union(
    v.null(),
    v.object({
      id: v.string(),
      token: v.string(),
      created_at: v.string(),
      expires_at: v.string(),
      max_uses: v.number(),
      uses: v.number(),
      revoked_at: v.union(v.string(), v.null()),
    }),
  ),
  handler: async (ctx, args) => {
    const userId = await currentUserId(ctx);
    const tripId = normalizeId(ctx, "trips", args.tripId);
    const trip = tripId ? await ctx.db.get(tripId) : null;
    if (trip === null || userId === null || trip.organizerId !== userId) return null;
    const invite = await ctx.db
      .query("tripInvites")
      .withIndex("by_trip", (q) => q.eq("tripId", trip._id))
      .order("desc")
      .first();
    if (invite === null) return null;
    return {
      id: invite._id as string,
      token: invite.token,
      created_at: iso(invite._creationTime),
      expires_at: iso(invite.expiresAt),
      max_uses: invite.maxUses,
      uses: invite.uses,
      revoked_at: invite.revokedAt === undefined ? null : iso(invite.revokedAt),
    };
  },
});

/** Links bring in new accounts only when the caller's own address is allow-listed. */
export const canInviteNewAccounts = query({
  args: {},
  returns: v.boolean(),
  handler: async (ctx) => accountIsAllowlisted(ctx, await currentUserId(ctx)),
});

/**
 * What an invite page may show: trip name, dates, organizer's name and
 * member count. `tripId` only for someone already in the trip. Nothing for
 * a dead link or for someone blocked with anyone on the trip.
 */
export const preview = query({
  args: { token: v.string() },
  returns: v.union(
    v.null(),
    v.object({
      trip_id: v.union(v.string(), v.null()),
      trip_name: v.string(),
      start_date: v.union(v.string(), v.null()),
      end_date: v.union(v.string(), v.null()),
      organizer_display_name: v.string(),
      member_count: v.number(),
    }),
  ),
  handler: async (ctx, { token }) => {
    const userId = await currentUserId(ctx);
    const invite = await inviteByToken(ctx, token);
    if (invite === null) return null;
    const trip = await ctx.db.get(invite.tripId);
    if (trip === null) return null;
    const member = await isTripMember(ctx, trip._id, userId);
    if (
      !member &&
      (inviteProblem(invite) !== null || (await blockedWithTrip(ctx, trip._id, userId)))
    ) {
      return null;
    }
    const organizer = await profileOf(ctx, trip.organizerId);
    if (organizer === null) return null;
    return {
      trip_id: member ? (trip._id as string) : null,
      trip_name: trip.name,
      start_date: trip.startDate ?? null,
      end_date: trip.endDate ?? null,
      organizer_display_name: organizer.displayName,
      member_count: (await tripMemberRows(ctx, trip._id)).length,
    };
  },
});

/** Make a new link, revoking the trip's current one (organizer only). */
export const create = mutation({
  args: { tripId: v.string(), expiresInDays: v.number(), maxUses: v.number() },
  returns: v.object({ status: v.string(), token: v.union(v.string(), v.null()) }),
  handler: async (ctx, args) => {
    const fail = (status: string) => ({ status, token: null });
    const userId = await currentUserId(ctx);
    if (userId === null) return fail("unauthorized");
    const tripId = normalizeId(ctx, "trips", args.tripId);
    if (tripId === null || !(await isTripMember(ctx, tripId, userId))) return fail("not_found");
    const trip = await ctx.db.get(tripId);
    if (trip === null) return fail("not_found");
    if (trip.organizerId !== userId) return fail("forbidden");
    if (!Number.isInteger(args.expiresInDays) || args.expiresInDays < 1 || args.expiresInDays > 30) {
      return fail("invalid_expiry");
    }
    if (!Number.isInteger(args.maxUses) || args.maxUses < 1 || args.maxUses > 50) {
      return fail("invalid_max_uses");
    }
    if ((await consumeRateLimit(ctx, userId, "trip_invite")) > 0) return fail("rate_limited");

    const now = Date.now();
    for (const invite of await ctx.db
      .query("tripInvites")
      .withIndex("by_trip", (q) => q.eq("tripId", tripId))
      .take(1000)) {
      if (invite.revokedAt === undefined) await ctx.db.patch(invite._id, { revokedAt: now });
    }
    const token = newInviteToken();
    await ctx.db.insert("tripInvites", {
      tripId,
      token,
      createdBy: userId,
      expiresAt: now + args.expiresInDays * DAY_MS,
      maxUses: args.maxUses,
      uses: 0,
    });
    return { status: "ok", token };
  },
});

export const revoke = mutation({
  args: { inviteId: v.string() },
  returns: v.string(),
  handler: async (ctx, args) => {
    const userId = await currentUserId(ctx);
    if (userId === null) return "unauthorized";
    const inviteId = normalizeId(ctx, "tripInvites", args.inviteId);
    const invite = inviteId ? await ctx.db.get(inviteId) : null;
    if (invite === null || !(await isTripMember(ctx, invite.tripId, userId))) return "not_found";
    const trip = await ctx.db.get(invite.tripId);
    if (trip?.organizerId !== userId) return "forbidden";
    if ((await consumeRateLimit(ctx, userId, "trip_invite")) > 0) return "rate_limited";
    if (invite.revokedAt === undefined) await ctx.db.patch(invite._id, { revokedAt: Date.now() });
    return "ok";
  },
});

/** Join a trip by its link. Already a member: `already_member` with the trip. */
export const accept = mutation({
  args: { token: v.string() },
  returns: v.object({ status: v.string(), tripId: v.union(v.string(), v.null()) }),
  handler: async (ctx, { token }) => {
    const fail = (status: string) => ({ status, tripId: null });
    const userId = await currentUserId(ctx);
    if (userId === null || (await profileOf(ctx, userId)) === null) return fail("unauthorized");
    const invite = await inviteByToken(ctx, token);
    if (invite === null) return fail("invalid");
    if (await isTripMember(ctx, invite.tripId, userId)) {
      return { status: "already_member", tripId: invite.tripId as string };
    }
    if (await blockedWithTrip(ctx, invite.tripId, userId)) return fail("invalid");
    const problem = inviteProblem(invite);
    if (problem) return fail(problem);
    if ((await consumeRateLimit(ctx, userId, "trip_join")) > 0) return fail("rate_limited");
    await joinTripByInvite(ctx, invite, userId);
    return { status: "ok", tripId: invite.tripId as string };
  },
});
