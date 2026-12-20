import { v } from "convex/values";

import type { Doc, Id } from "./_generated/dataModel";
import { mutation, query, type MutationCtx, type QueryCtx } from "./_generated/server";
import { currentUserId, profileOf } from "./lib/auth";
import { consumeRateLimit } from "./lib/rateLimit";
import { isSupportedCurrency, trimLine, tripDetailsProblem } from "./lib/text";
import {
  departureBlocker,
  isTripMember,
  iso,
  liveExpenses,
  membership,
  normalizeId,
  tripMemberRows,
  tripNets,
  tripSettlements,
} from "./lib/trips";
import { tripVisibility } from "./schema";

export const tripRow = v.object({
  id: v.string(),
  organizer_id: v.string(),
  name: v.string(),
  description: v.union(v.string(), v.null()),
  start_date: v.union(v.string(), v.null()),
  end_date: v.union(v.string(), v.null()),
  visibility: tripVisibility,
  currency: v.string(),
  created_at: v.string(),
  updated_at: v.string(),
});

export function toTripRow(trip: Doc<"trips">) {
  return {
    id: trip._id as string,
    organizer_id: trip.organizerId as string,
    name: trip.name,
    description: trip.description ?? null,
    start_date: trip.startDate ?? null,
    end_date: trip.endDate ?? null,
    visibility: trip.visibility,
    currency: trip.currency,
    created_at: iso(trip._creationTime),
    updated_at: iso(trip.updatedAt),
  };
}

/** `get_trip`: public and unlisted trips for anyone, private ones for members. */
async function visibleTrip(
  ctx: QueryCtx | MutationCtx,
  rawId: string,
  userId: Id<"users"> | null,
): Promise<Doc<"trips"> | null> {
  const tripId = normalizeId(ctx, "trips", rawId);
  if (tripId === null) return null;
  const trip = await ctx.db.get(tripId);
  if (trip === null) return null;
  if (
    trip.visibility === "public" ||
    trip.visibility === "unlisted" ||
    trip.organizerId === userId ||
    (await isTripMember(ctx, tripId, userId))
  ) {
    return trip;
  }
  return null;
}

/** Trips the caller belongs to, newest first, with member counts. */
export const listMine = query({
  args: { limit: v.optional(v.number()) },
  returns: v.array(v.object({ ...tripRow.fields, memberCount: v.number() })),
  handler: async (ctx, { limit }) => {
    const userId = await currentUserId(ctx);
    if (userId === null) return [];
    const memberships = await ctx.db
      .query("tripMembers")
      .withIndex("by_user", (q) => q.eq("userId", userId))
      .take(500);
    const trips = (await Promise.all(memberships.map((m) => ctx.db.get(m.tripId))))
      .filter((trip): trip is Doc<"trips"> => trip !== null)
      .sort((a, b) => b._creationTime - a._creationTime)
      .slice(0, Math.min(Math.max(Math.trunc(limit ?? 20), 1), 100));
    return await Promise.all(
      trips.map(async (trip) => ({
        ...toTripRow(trip),
        memberCount: (await tripMemberRows(ctx, trip._id)).length,
      })),
    );
  },
});

export const get = query({
  args: { tripId: v.string() },
  returns: v.union(tripRow, v.null()),
  handler: async (ctx, { tripId }) => {
    const trip = await visibleTrip(ctx, tripId, await currentUserId(ctx));
    return trip ? toTripRow(trip) : null;
  },
});

/**
 * Members with handles and names, organizer first. Members only, even on a
 * public trip. A block between two members doesn't hide either name here.
 */
export const members = query({
  args: { tripId: v.string() },
  returns: v.array(
    v.object({
      profile_id: v.string(),
      handle: v.string(),
      display_name: v.string(),
      role: v.union(v.literal("organizer"), v.literal("member")),
      joined_at: v.string(),
    }),
  ),
  handler: async (ctx, args) => {
    const userId = await currentUserId(ctx);
    const tripId = normalizeId(ctx, "trips", args.tripId);
    if (tripId === null || !(await isTripMember(ctx, tripId, userId))) return [];
    const rows = await tripMemberRows(ctx, tripId);
    const withProfiles = await Promise.all(
      rows.map(async (row) => ({ row, profile: await profileOf(ctx, row.userId) })),
    );
    return withProfiles
      .filter((x): x is { row: Doc<"tripMembers">; profile: Doc<"profiles"> } => x.profile !== null)
      .sort(
        (a, b) =>
          Number(b.row.role === "organizer") - Number(a.row.role === "organizer") ||
          a.row.joinedAt - b.row.joinedAt ||
          a.profile.handle.localeCompare(b.profile.handle),
      )
      .map(({ row, profile }) => ({
        profile_id: row.userId as string,
        handle: profile.handle,
        display_name: profile.displayName,
        role: row.role,
        joined_at: iso(row.joinedAt),
      }));
  },
});

/** People who left but still appear on the ledger. Members only; names, no amounts. */
export const formerMembers = query({
  args: { tripId: v.string() },
  returns: v.array(v.object({ profile_id: v.string(), display_name: v.string() })),
  handler: async (ctx, args) => {
    const userId = await currentUserId(ctx);
    const tripId = normalizeId(ctx, "trips", args.tripId);
    if (tripId === null || !(await isTripMember(ctx, tripId, userId))) return [];

    const onLedger = new Set<Id<"users">>();
    const expenses = await liveExpenses(ctx, tripId);
    const live = new Set(expenses.map((e) => e._id));
    for (const expense of expenses) onLedger.add(expense.payerId);
    for (const share of await ctx.db
      .query("expenseShares")
      .withIndex("by_trip", (q) => q.eq("tripId", tripId))
      .take(10000)) {
      if (live.has(share.expenseId)) onLedger.add(share.memberId);
    }
    for (const s of await tripSettlements(ctx, tripId)) {
      onLedger.add(s.fromId);
      onLedger.add(s.toId);
    }
    const current = new Set((await tripMemberRows(ctx, tripId)).map((m) => m.userId));
    const former = [];
    for (const id of onLedger) {
      if (current.has(id)) continue;
      const profile = await profileOf(ctx, id);
      if (profile) former.push({ profile_id: id as string, display_name: profile.displayName });
    }
    return former.sort(
      (a, b) =>
        a.display_name.localeCompare(b.display_name) || a.profile_id.localeCompare(b.profile_id),
    );
  },
});

export const isMember = query({
  args: { tripId: v.string(), profileId: v.string() },
  returns: v.boolean(),
  handler: async (ctx, args) => {
    const viewerId = await currentUserId(ctx);
    const tripId = normalizeId(ctx, "trips", args.tripId);
    const profileId = normalizeId(ctx, "users", args.profileId);
    if (tripId === null || profileId === null) return false;
    // Membership is visible to co-members only.
    if (!(await isTripMember(ctx, tripId, viewerId))) return false;
    return await isTripMember(ctx, tripId, profileId);
  },
});

const details = {
  name: v.string(),
  description: v.optional(v.union(v.string(), v.null())),
  startDate: v.optional(v.union(v.string(), v.null())),
  endDate: v.optional(v.union(v.string(), v.null())),
};

function cleanDetails(args: {
  name: string;
  description?: string | null;
  startDate?: string | null;
  endDate?: string | null;
}) {
  const description = trimLine(args.description);
  return {
    name: trimLine(args.name),
    description: description.length > 0 ? description : null,
    startDate: args.startDate ?? null,
    endDate: args.endDate ?? null,
  };
}

/** Create a private trip with the caller as organizer (and first member). */
export const create = mutation({
  args: { ...details, currency: v.string() },
  returns: v.object({ status: v.string(), tripId: v.union(v.string(), v.null()) }),
  handler: async (ctx, args) => {
    const userId = await currentUserId(ctx);
    if (userId === null || (await profileOf(ctx, userId)) === null) {
      return { status: "unauthorized", tripId: null };
    }
    const d = cleanDetails(args);
    const problem = tripDetailsProblem(d.name, d.description, d.startDate, d.endDate);
    if (problem) return { status: problem, tripId: null };
    if (!isSupportedCurrency(args.currency)) return { status: "invalid_currency", tripId: null };
    if ((await consumeRateLimit(ctx, userId, "trip_create")) > 0) {
      return { status: "rate_limited", tripId: null };
    }
    const now = Date.now();
    const tripId = await ctx.db.insert("trips", {
      organizerId: userId,
      name: d.name,
      description: d.description ?? undefined,
      startDate: d.startDate ?? undefined,
      endDate: d.endDate ?? undefined,
      visibility: "private",
      currency: args.currency,
      updatedAt: now,
    });
    await ctx.db.insert("tripMembers", { tripId, userId, role: "organizer", joinedAt: now });
    return { status: "ok", tripId };
  },
});

/** Member + organizer check shared by the organizer-only writes. */
async function organizerTrip(
  ctx: MutationCtx,
  rawTripId: string,
  userId: Id<"users">,
): Promise<{ trip: Doc<"trips"> } | { status: "not_found" | "forbidden" }> {
  const tripId = normalizeId(ctx, "trips", rawTripId);
  if (tripId === null || !(await isTripMember(ctx, tripId, userId))) {
    return { status: "not_found" };
  }
  const trip = await ctx.db.get(tripId);
  if (trip === null) return { status: "not_found" };
  if (trip.organizerId !== userId) return { status: "forbidden" };
  return { trip };
}

/** Replace a trip's details (organizer only). The currency never changes. */
export const update = mutation({
  args: { tripId: v.string(), ...details },
  returns: v.string(),
  handler: async (ctx, args) => {
    const userId = await currentUserId(ctx);
    if (userId === null) return "unauthorized";
    const found = await organizerTrip(ctx, args.tripId, userId);
    if ("status" in found) return found.status;
    const d = cleanDetails(args);
    const problem = tripDetailsProblem(d.name, d.description, d.startDate, d.endDate);
    if (problem) return problem;
    if ((await consumeRateLimit(ctx, userId, "trip_write")) > 0) return "rate_limited";
    await ctx.db.patch(found.trip._id, {
      name: d.name,
      description: d.description ?? undefined,
      startDate: d.startDate ?? undefined,
      endDate: d.endDate ?? undefined,
      updatedAt: Date.now(),
    });
    return "ok";
  },
});

/** Delete a trip and everything in it (organizer only, everyone settled). */
export const remove = mutation({
  args: { tripId: v.string() },
  returns: v.string(),
  handler: async (ctx, args) => {
    const userId = await currentUserId(ctx);
    if (userId === null) return "unauthorized";
    const found = await organizerTrip(ctx, args.tripId, userId);
    if ("status" in found) return found.status;
    const tripId = found.trip._id;

    const nets = await tripNets(ctx, tripId);
    const members = await tripMemberRows(ctx, tripId);
    for (const member of members) {
      const blocker = await departureBlocker(ctx, tripId, member.userId, nets);
      if (blocker) return blocker;
    }
    if ((await consumeRateLimit(ctx, userId, "trip_write")) > 0) return "rate_limited";

    await deleteTripContents(ctx, tripId, members);
    await ctx.db.delete(tripId);
    return "ok";
  },
});

async function deleteTripContents(
  ctx: MutationCtx,
  tripId: Id<"trips">,
  members: Doc<"tripMembers">[],
) {
  for (const member of members) await ctx.db.delete(member._id);
  const rows = [
    ...(await ctx.db.query("expenseShares").withIndex("by_trip", (q) => q.eq("tripId", tripId)).take(4000)),
    ...(await ctx.db.query("expenses").withIndex("by_trip", (q) => q.eq("tripId", tripId)).take(1000)),
    ...(await ctx.db.query("settlements").withIndex("by_trip", (q) => q.eq("tripId", tripId)).take(1000)),
    ...(await ctx.db.query("tripInvites").withIndex("by_trip", (q) => q.eq("tripId", tripId)).take(500)),
    ...(await ctx.db.query("tripPosts").withIndex("by_trip", (q) => q.eq("tripId", tripId)).take(1000)),
  ];
  for (const row of rows) await ctx.db.delete(row._id);
  // Reports outlive the trip (`trip_id` set null), keeping what was reported.
  for (const report of await ctx.db
    .query("reports")
    .withIndex("by_trip", (q) => q.eq("tripId", tripId))
    .take(4000)) {
    await ctx.db.patch(report._id, { tripId: undefined });
  }
}

/** Leave a trip. The organizer can't; nobody can with an unsettled balance. */
export const leave = mutation({
  args: { tripId: v.string() },
  returns: v.string(),
  handler: async (ctx, args) => {
    const userId = await currentUserId(ctx);
    if (userId === null) return "unauthorized";
    const tripId = normalizeId(ctx, "trips", args.tripId);
    const row = tripId ? await membership(ctx, tripId, userId) : null;
    if (tripId === null || row === null) return "not_found";
    if (row.role === "organizer") return "organizer_cannot_leave";
    const blocker = await departureBlocker(ctx, tripId, userId);
    if (blocker) return blocker;
    if ((await consumeRateLimit(ctx, userId, "trip_write")) > 0) return "rate_limited";
    await ctx.db.delete(row._id);
    return "ok";
  },
});

/** Remove a member (organizer only; never the organizer). */
export const removeMember = mutation({
  args: { tripId: v.string(), profileId: v.string() },
  returns: v.string(),
  handler: async (ctx, args) => {
    const userId = await currentUserId(ctx);
    if (userId === null) return "unauthorized";
    const found = await organizerTrip(ctx, args.tripId, userId);
    if ("status" in found) return found.status;
    const tripId = found.trip._id;
    const profileId = normalizeId(ctx, "users", args.profileId);
    const row = profileId ? await membership(ctx, tripId, profileId) : null;
    if (profileId === null || row === null) return "not_a_member";
    if (row.role === "organizer") return "cannot_remove_organizer";
    const blocker = await departureBlocker(ctx, tripId, profileId);
    if (blocker) return blocker;
    if ((await consumeRateLimit(ctx, userId, "trip_write")) > 0) return "rate_limited";
    await ctx.db.delete(row._id);
    return "ok";
  },
});
