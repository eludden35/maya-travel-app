import { v } from "convex/values";

import type { Doc, Id } from "./_generated/dataModel";
import { query, type QueryCtx } from "./_generated/server";
import { currentUserId } from "./lib/auth";
import { imageUrl } from "./lib/media";
import { blockedPeople } from "./lib/people";
import { isTripMember, tripMemberRows } from "./lib/trips";
import { toTripCard, tripCard } from "./trips";

/**
 * Finding trips and people. Trips here are public ones only: a private or
 * unlisted trip never shows up, and neither does a trip organized by someone
 * the caller is in a block with. Cards carry nothing members-only (ADR 0002).
 */

const exploreCard = v.object({
  ...tripCard.fields,
  lat: v.union(v.number(), v.null()),
  lng: v.union(v.number(), v.null()),
});

const SCAN = 400;
const SHOWN = 60;
export const GROUP_SIZES = {
  small: [1, 4],
  medium: [5, 8],
  large: [9, Infinity],
} as const;

/**
 * Public trips that haven't ended, soonest first, undated last. `from` and
 * `to` keep trips that overlap those days.
 */
export const trips = query({
  args: {
    today: v.string(),
    vibe: v.optional(v.string()),
    from: v.optional(v.string()),
    to: v.optional(v.string()),
    size: v.optional(v.union(v.literal("small"), v.literal("medium"), v.literal("large"))),
  },
  returns: v.array(exploreCard),
  handler: async (ctx, args) => {
    const userId = await currentUserId(ctx);
    if (userId === null) return [];
    const blocked = await blockedPeople(ctx, userId);
    const all = await ctx.db
      .query("trips")
      .withIndex("by_visibility_end", (q) => q.eq("visibility", "public").gte("endDate", args.today))
      .take(SCAN);
    // Without an end date a trip sorts apart: undated, or only a start.
    const open = await ctx.db
      .query("trips")
      .withIndex("by_visibility_end", (q) => q.eq("visibility", "public").eq("endDate", undefined))
      .take(SCAN);
    const [min, max] = args.size ? GROUP_SIZES[args.size] : [0, Infinity];
    const matches = [...all, ...open]
      .filter((trip) => {
        if (blocked.has(trip.organizerId)) return false;
        if (args.vibe && !trip.vibes?.includes(args.vibe)) return false;
        const start = trip.startDate;
        const end = trip.endDate ?? start;
        if (end !== undefined && end < args.today) return false;
        if (args.from || args.to) {
          if (end === undefined) return false;
          if (args.from && end < args.from) return false;
          if (args.to && (start ?? end) > args.to) return false;
        }
        return true;
      })
      .sort((a, b) => (a.startDate ?? "9999").localeCompare(b.startDate ?? "9999"));

    const cards = [];
    for (const trip of matches) {
      if (cards.length >= SHOWN) break;
      if (args.size) {
        const people = (await tripMemberRows(ctx, trip._id)).length;
        if (people < min || people > max) continue;
      }
      cards.push(await toExploreCard(ctx, trip, userId));
    }
    return cards;
  },
});

async function toExploreCard(ctx: QueryCtx, trip: Doc<"trips">, userId: Id<"users">) {
  return {
    ...(await toTripCard(ctx, trip, await isTripMember(ctx, trip._id, userId))),
    lat: trip.lat ?? null,
    lng: trip.lng ?? null,
  };
}

/**
 * Trips by name or destination, and people by name or handle. Trips are the
 * caller's own, whatever their visibility, and public ones. A person who
 * turned off "Suggest me to other people" is found by exact handle only.
 */
export const search = query({
  args: { text: v.string() },
  returns: v.object({
    trips: v.array(tripCard),
    people: v.array(
      v.object({
        id: v.string(),
        handle: v.string(),
        display_name: v.string(),
        bio: v.union(v.string(), v.null()),
        avatar_url: v.union(v.string(), v.null()),
      }),
    ),
  }),
  handler: async (ctx, args) => {
    const userId = await currentUserId(ctx);
    const text = args.text.trim().slice(0, 100);
    if (userId === null || text.length < 2) return { trips: [], people: [] };
    const blocked = await blockedPeople(ctx, userId);
    const handle = text.replace(/^@/, "").toLowerCase();

    const [publicByName, publicByPlace, memberships, byName, byHandle] = await Promise.all([
      ctx.db
        .query("trips")
        .withSearchIndex("search_name", (q) => q.search("name", text).eq("visibility", "public"))
        .take(20),
      ctx.db
        .query("trips")
        .withSearchIndex("search_destination", (q) =>
          q.search("destination", text).eq("visibility", "public"),
        )
        .take(20),
      ctx.db
        .query("tripMembers")
        .withIndex("by_user", (q) => q.eq("userId", userId))
        .take(500),
      ctx.db
        .query("profiles")
        .withSearchIndex("search_name", (q) => q.search("displayName", text).eq("isDiscoverable", true))
        .take(20),
      ctx.db
        .query("profiles")
        .withIndex("by_handle", (q) => q.gte("handle", handle).lt("handle", `${handle}\uffff`))
        .take(20),
    ]);

    const mine = (await Promise.all(memberships.map((m) => ctx.db.get(m.tripId)))).filter(
      (trip) =>
        trip !== null &&
        [trip.name, trip.destination].some((part) => part?.toLowerCase().includes(text.toLowerCase())),
    ) as Doc<"trips">[];
    const found = new Map(mine.map((trip) => [trip._id, trip]));
    for (const trip of [...publicByName, ...publicByPlace]) {
      if (!blocked.has(trip.organizerId)) found.set(trip._id, trip);
    }

    const people = new Map<Id<"users">, Doc<"profiles">>();
    for (const profile of [...byHandle, ...byName]) {
      if (profile.userId === userId || blocked.has(profile.userId)) continue;
      if (profile.isDiscoverable || profile.handle === handle) people.set(profile.userId, profile);
    }
    return {
      trips: await Promise.all(
        [...found.values()]
          .slice(0, 20)
          .map(async (trip) => toTripCard(ctx, trip, await isTripMember(ctx, trip._id, userId))),
      ),
      people: await Promise.all(
        [...people.values()].slice(0, 20).map(async (profile) => ({
          id: profile.userId as string,
          handle: profile.handle,
          display_name: profile.displayName,
          bio: profile.bio ?? null,
          avatar_url: await imageUrl(ctx, profile.avatarImageId),
        })),
      ),
    };
  },
});
