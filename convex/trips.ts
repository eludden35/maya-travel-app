import { v } from "convex/values";

import type { Doc, Id } from "./_generated/dataModel";
import { mutation, query, type MutationCtx, type QueryCtx } from "./_generated/server";
import { currentUserId, profileOf } from "./lib/auth";
import { claimImage, dropImage, imageUrl } from "./lib/media";
import { deleteTripPlan } from "./lib/plan";
import { deletePost } from "./lib/posts";
import { consumeRateLimit } from "./lib/rateLimit";
import { placeArea, placeKind } from "./lib/places";
import { fileReport } from "./lib/reports";
import { isSupportedCurrency, trimLine, tripDetailsProblem, tripLookProblem } from "./lib/text";
import {
  blockedEitherWay,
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
  destination: v.union(v.string(), v.null()),
  vibes: v.array(v.string()),
  stamp: v.union(v.string(), v.null()),
  cover_url: v.union(v.string(), v.null()),
  created_at: v.string(),
  updated_at: v.string(),
});

export async function toTripRow(ctx: QueryCtx | MutationCtx, trip: Doc<"trips">) {
  return {
    id: trip._id as string,
    organizer_id: trip.organizerId as string,
    name: trip.name,
    description: trip.description ?? null,
    start_date: trip.startDate ?? null,
    end_date: trip.endDate ?? null,
    visibility: trip.visibility,
    currency: trip.currency,
    destination: trip.destination ?? null,
    vibes: trip.vibes ?? [],
    stamp: trip.stamp ?? null,
    cover_url: await imageUrl(ctx, trip.coverImageId),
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
    const trips = (await tripsOf(ctx, userId)).slice(0, Math.min(Math.max(Math.trunc(limit ?? 20), 1), 100));
    return await Promise.all(
      trips.map(async (trip) => ({
        ...(await toTripRow(ctx, trip)),
        memberCount: (await tripMemberRows(ctx, trip._id)).length,
      })),
    );
  },
});

const COUNT_CAP = 100;
const CARD_FACES = 4;

export const tripCard = v.object({
  ...tripRow.fields,
  memberCount: v.number(),
  /** The first few people, organizer first, for the avatar stack. */
  faces: v.array(
    v.object({
      profile_id: v.string(),
      display_name: v.string(),
      avatar_url: v.union(v.string(), v.null()),
    }),
  ),
  /** Members only; `null` on a card for someone outside the trip. Capped at 100. */
  postCount: v.union(v.number(), v.null()),
  expenseCount: v.union(v.number(), v.null()),
});

/**
 * A trip as a card. Who's going, notes and expenses are for members only,
 * on every visibility (ADR 0002), so an outsider's card carries none of them.
 */
export async function toTripCard(ctx: QueryCtx, trip: Doc<"trips">, isMember: boolean) {
  const rows = await tripMemberRows(ctx, trip._id);
  if (!isMember) {
    return {
      ...(await toTripRow(ctx, trip)),
      memberCount: rows.length,
      faces: [],
      postCount: null,
      expenseCount: null,
    };
  }
  const first = [...rows]
    .sort(
      (a, b) =>
        Number(b.role === "organizer") - Number(a.role === "organizer") || a.joinedAt - b.joinedAt,
    )
    .slice(0, CARD_FACES);
  const [profiles, notes, expenses] = await Promise.all([
    Promise.all(first.map((row) => profileOf(ctx, row.userId))),
    ctx.db
      .query("tripPosts")
      .withIndex("by_trip", (q) => q.eq("tripId", trip._id))
      .take(COUNT_CAP),
    ctx.db
      .query("expenses")
      .withIndex("by_trip", (q) => q.eq("tripId", trip._id))
      .order("desc")
      .take(COUNT_CAP),
  ]);
  return {
    ...(await toTripRow(ctx, trip)),
    memberCount: rows.length,
    faces: await Promise.all(
      profiles
        .filter((profile) => profile !== null)
        .map(async (profile) => ({
          profile_id: profile.userId as string,
          display_name: profile.displayName,
          avatar_url: await imageUrl(ctx, profile.avatarImageId),
        })),
    ),
    postCount: notes.filter((n) => n.takenDownAt === undefined && n.hiddenAt === undefined).length,
    expenseCount: expenses.filter((expense) => expense.deletedAt === undefined).length,
  };
}

async function tripsOf(ctx: QueryCtx, userId: Id<"users">): Promise<Doc<"trips">[]> {
  const memberships = await ctx.db
    .query("tripMembers")
    .withIndex("by_user", (q) => q.eq("userId", userId))
    .take(500);
  return (await Promise.all(memberships.map((m) => ctx.db.get(m.tripId))))
    .filter((trip): trip is Doc<"trips"> => trip !== null)
    .sort((a, b) => b._creationTime - a._creationTime);
}

/** The caller's trips as cards, newest first (at most 60). */
export const cards = query({
  args: {},
  returns: v.array(tripCard),
  handler: async (ctx) => {
    const userId = await currentUserId(ctx);
    if (userId === null) return [];
    const trips = (await tripsOf(ctx, userId)).slice(0, 60);
    return await Promise.all(trips.map((trip) => toTripCard(ctx, trip, true)));
  },
});

/**
 * The trips on someone's profile, as far as the caller may know: their own
 * all, else the trips they share, plus public trips that person organizes.
 * Being a member of a public trip isn't public (the member list is
 * members-only), so a public trip they merely joined is left out. Nothing
 * across a block, either way.
 */
export const forProfile = query({
  args: { profileId: v.string() },
  returns: v.array(tripCard),
  handler: async (ctx, args) => {
    const viewerId = await currentUserId(ctx);
    const profileId = normalizeId(ctx, "users", args.profileId);
    if (viewerId === null || profileId === null) return [];
    if (profileId !== viewerId && (await blockedEitherWay(ctx, viewerId, profileId))) return [];

    const cards = [];
    for (const trip of await tripsOf(ctx, profileId)) {
      if (cards.length >= 24) break;
      const shared = profileId === viewerId || (await isTripMember(ctx, trip._id, viewerId));
      const publicHost = trip.visibility === "public" && trip.organizerId === profileId;
      if (shared || publicHost) cards.push(await toTripCard(ctx, trip, shared));
    }
    return cards;
  },
});

export const get = query({
  args: { tripId: v.string() },
  returns: v.union(
    v.object({
      ...tripRow.fields,
      /** For the map. `null` until the organizer picks a place, even if there's typed text. */
      place: v.union(
        v.null(),
        v.object({ lat: v.number(), lng: v.number(), kind: placeKind, area: v.union(placeArea, v.null()) }),
      ),
    }),
    v.null(),
  ),
  handler: async (ctx, { tripId }) => {
    const trip = await visibleTrip(ctx, tripId, await currentUserId(ctx));
    if (trip === null) return null;
    const { place, lat, lng } = trip;
    return {
      ...(await toTripRow(ctx, trip)),
      place:
        place && lat !== undefined && lng !== undefined
          ? { lat, lng, kind: place.kind, area: place.area ?? null }
          : null,
    };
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
      avatar_url: v.union(v.string(), v.null()),
      role: v.union(v.literal("organizer"), v.literal("planner"), v.literal("member")),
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
    const onTrip = withProfiles
      .filter((x): x is { row: Doc<"tripMembers">; profile: Doc<"profiles"> } => x.profile !== null)
      .sort(
        (a, b) =>
          Number(b.row.role === "organizer") - Number(a.row.role === "organizer") ||
          a.row.joinedAt - b.row.joinedAt ||
          a.profile.handle.localeCompare(b.profile.handle),
      );
    return await Promise.all(
      onTrip.map(async ({ row, profile }) => ({
        profile_id: row.userId as string,
        handle: profile.handle,
        display_name: profile.displayName,
        avatar_url: await imageUrl(ctx, profile.avatarImageId),
        role: row.role,
        joined_at: iso(row.joinedAt),
      })),
    );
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
  /**
   * A place from `places.search`, by id; `null` for "not decided yet". Unset:
   * none on a new trip, unchanged on an existing one.
   */
  placeId: v.optional(v.union(v.string(), v.null())),
  vibes: v.optional(v.array(v.string())),
  stamp: v.optional(v.union(v.string(), v.null())),
  /** Unset: private on a new trip, unchanged on an existing one. */
  visibility: v.optional(tripVisibility),
};

function cleanDetails(args: {
  name: string;
  description?: string | null;
  startDate?: string | null;
  endDate?: string | null;
  vibes?: string[];
  stamp?: string | null;
}) {
  const description = trimLine(args.description);
  return {
    name: trimLine(args.name),
    description: description.length > 0 ? description : null,
    startDate: args.startDate ?? null,
    endDate: args.endDate ?? null,
    vibes: args.vibes ?? [],
    stamp: trimLine(args.stamp).toUpperCase() || null,
  };
}

function detailsProblem(d: ReturnType<typeof cleanDetails>) {
  return (
    tripDetailsProblem(d.name, d.description, d.startDate, d.endDate) ??
    tripLookProblem(d.vibes, d.stamp)
  );
}

/** The stored fields; `undefined` clears an optional one. */
function detailsFields(d: ReturnType<typeof cleanDetails>) {
  return {
    name: d.name,
    description: d.description ?? undefined,
    startDate: d.startDate ?? undefined,
    endDate: d.endDate ?? undefined,
    vibes: d.vibes.length > 0 ? d.vibes : undefined,
    stamp: d.stamp ?? undefined,
  };
}

/**
 * The stored fields for where a trip is going, all from the server's own
 * record of the place. An unknown id is refused, so nobody can make one up.
 */
async function placeFields(ctx: MutationCtx, rawId: string | null) {
  if (rawId === null) {
    return { destination: undefined, place: undefined, lat: undefined, lng: undefined };
  }
  const id = normalizeId(ctx, "geoPlaces", rawId);
  const place = id === null ? null : await ctx.db.get(id);
  if (place === null) return "invalid_place";
  return {
    destination: place.label,
    place: { id: place._id, kind: place.kind, area: place.area },
    lat: place.lat,
    lng: place.lng,
  };
}

/** Create a trip, private unless asked otherwise, with the caller as organizer (and first member). */
export const create = mutation({
  args: { ...details, currency: v.string() },
  returns: v.object({ status: v.string(), tripId: v.union(v.string(), v.null()) }),
  handler: async (ctx, args) => {
    const userId = await currentUserId(ctx);
    if (userId === null || (await profileOf(ctx, userId)) === null) {
      return { status: "unauthorized", tripId: null };
    }
    const d = cleanDetails(args);
    const problem = detailsProblem(d);
    if (problem) return { status: problem, tripId: null };
    if (!isSupportedCurrency(args.currency)) return { status: "invalid_currency", tripId: null };
    const where = await placeFields(ctx, args.placeId ?? null);
    if (typeof where === "string") return { status: where, tripId: null };
    const visibility = args.visibility ?? "private";
    if (visibility === "public" && !where.place) return { status: "place_required", tripId: null };
    if ((await consumeRateLimit(ctx, userId, "trip_create")) > 0) {
      return { status: "rate_limited", tripId: null };
    }
    const now = Date.now();
    const tripId = await ctx.db.insert("trips", {
      organizerId: userId,
      ...detailsFields(d),
      ...where,
      visibility,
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
    const problem = detailsProblem(d);
    if (problem) return problem;
    const where = args.placeId === undefined ? { place: found.trip.place } : await placeFields(ctx, args.placeId);
    if (typeof where === "string") return where;
    if ((args.visibility ?? found.trip.visibility) === "public" && !where.place) return "place_required";
    if ((await consumeRateLimit(ctx, userId, "trip_write")) > 0) return "rate_limited";
    await ctx.db.patch(found.trip._id, {
      ...detailsFields(d),
      ...where,
      ...(args.visibility ? { visibility: args.visibility } : {}),
      updatedAt: Date.now(),
    });
    return "ok";
  },
});

/** Set a trip's cover to one of the organizer's uploads, or `null` to remove it. */
export const setCover = mutation({
  args: { tripId: v.string(), imageId: v.union(v.string(), v.null()) },
  returns: v.string(),
  handler: async (ctx, args) => {
    const userId = await currentUserId(ctx);
    if (userId === null) return "unauthorized";
    const found = await organizerTrip(ctx, args.tripId, userId);
    if ("status" in found) return found.status;
    if ((await consumeRateLimit(ctx, userId, "trip_write")) > 0) return "rate_limited";
    let coverImageId: Id<"images"> | undefined;
    if (args.imageId !== null) {
      const claimed = await claimImage(ctx, userId, args.imageId, "cover");
      if (claimed === null) return "invalid_photo";
      coverImageId = claimed;
    }
    await dropImage(ctx, found.trip.coverImageId);
    await ctx.db.patch(found.trip._id, { coverImageId, updatedAt: Date.now() });
    return "ok";
  },
});

/** Report a trip that strangers can see: its name, cover or description. */
export const report = mutation({
  args: { tripId: v.string(), reason: v.string(), note: v.optional(v.union(v.string(), v.null())) },
  returns: v.string(),
  handler: async (ctx, args) => {
    const userId = await currentUserId(ctx);
    if (userId === null) return "unauthorized";
    const trip = await visibleTrip(ctx, args.tripId, userId);
    if (trip === null) return "not_found";
    if (trip.organizerId === userId) return "own_post";
    return await fileReport(
      ctx,
      userId,
      {
        targetType: "trip",
        targetId: trip._id,
        tripId: trip._id,
        authorId: trip.organizerId,
        text: [trip.name, trip.description].filter(Boolean).join("\n"),
      },
      args.reason,
      args.note,
    );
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

    await deleteTrip(ctx, found.trip);
    return "ok";
  },
});

/** Delete a trip and everything in it. The caller has checked it may go. */
export async function deleteTrip(ctx: MutationCtx, trip: Doc<"trips">) {
  await deleteTripContents(ctx, trip._id, await tripMemberRows(ctx, trip._id));
  await dropImage(ctx, trip.coverImageId);
  await ctx.db.delete(trip._id);
}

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
    ...(await ctx.db.query("joinRequests").withIndex("by_trip_user", (q) => q.eq("tripId", tripId)).take(1000)),
    ...(await ctx.db.query("tripMoments").withIndex("by_trip", (q) => q.eq("tripId", tripId)).take(500)),
  ];
  for (const post of await ctx.db
    .query("tripPosts")
    .withIndex("by_trip", (q) => q.eq("tripId", tripId))
    .take(1000)) {
    await deletePost(ctx, post);
  }
  for (const row of rows) await ctx.db.delete(row._id);
  await deleteTripPlan(ctx, tripId);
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
