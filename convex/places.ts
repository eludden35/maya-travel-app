import { v } from "convex/values";

import { internal } from "./_generated/api";
import { env, internalAction, internalMutation } from "./_generated/server";

/**
 * Where a trip's destination is on the map. Looked up once after the
 * organizer saves it, never as they type, from OpenStreetMap's Nominatim:
 *
 *   https://operations.osmfoundation.org/policies/nominatim/
 *
 * That policy allows one request a second for the whole app, asks for an
 * identifying User-Agent, cached results and visible attribution (the map
 * shows it), and forbids autocomplete and bulk lookups. `claim` keeps the
 * pace across every user; `places` is the cache. A busier Jettison needs its
 * own geocoder: set GEOCODER_URL to a server with the same API.
 */

const PUBLIC_GEOCODER = "https://nominatim.openstreetmap.org/search";
const USER_AGENT = "Jettison trip planner (https://github.com/eludden35/maya-travel-app)";
const PACE_MS = 1200;

const keyOf = (destination: string) => destination.trim().toLowerCase().replace(/\s+/g, " ");

export const locate = internalAction({
  /** `hasTurn` once it has waited its turn, so it isn't put off again. */
  args: { tripId: v.id("trips"), hasTurn: v.optional(v.boolean()) },
  returns: v.null(),
  handler: async (ctx, args) => {
    const { tripId } = args;
    const next = await ctx.runMutation(internal.places.claim, args);
    if (next === null) return null;
    const url = new URL(env.GEOCODER_URL ?? PUBLIC_GEOCODER);
    url.search = new URLSearchParams({ q: next.query, format: "jsonv2", limit: "1" }).toString();
    let point: { lat: number; lng: number } | null = null;
    try {
      const response = await fetch(url, {
        headers: { "User-Agent": USER_AGENT, "Accept-Language": "en" },
      });
      if (!response.ok) throw new Error(`status ${response.status}`);
      const [hit] = (await response.json()) as { lat: string; lon: string }[];
      const [lat, lng] = [Number(hit?.lat), Number(hit?.lon)];
      if (hit && Math.abs(lat) <= 90 && Math.abs(lng) <= 180) point = { lat, lng };
    } catch (error) {
      // Not remembered, so the next save tries again. The trip still lists.
      console.warn("place lookup failed", error instanceof Error ? error.message : error);
      return null;
    }
    await ctx.runMutation(internal.places.remember, { tripId, query: next.query, point });
    return null;
  },
});

/** What to look up now, or `null`: already known, not needed, or put off to keep the pace. */
export const claim = internalMutation({
  args: { tripId: v.id("trips"), hasTurn: v.optional(v.boolean()) },
  returns: v.union(v.null(), v.object({ query: v.string() })),
  handler: async (ctx, { tripId, hasTurn }) => {
    const trip = await ctx.db.get(tripId);
    if (!trip?.destination || trip.lat !== undefined) return null;
    const query = keyOf(trip.destination);
    const known = await ctx.db
      .query("places")
      .withIndex("by_query", (q) => q.eq("query", query))
      .first();
    if (known !== null) {
      await ctx.db.patch(tripId, { lat: known.lat, lng: known.lng });
      return null;
    }
    if (hasTurn) return { query };
    const now = Date.now();
    const pace = await ctx.db.query("placePace").first();
    const turn = Math.max(now, pace?.nextAt ?? 0);
    if (pace === null) await ctx.db.insert("placePace", { nextAt: turn + PACE_MS });
    else await ctx.db.patch(pace._id, { nextAt: turn + PACE_MS });
    if (turn > now) {
      await ctx.scheduler.runAt(turn, internal.places.locate, { tripId, hasTurn: true });
      return null;
    }
    return { query };
  },
});

export const remember = internalMutation({
  args: {
    tripId: v.id("trips"),
    query: v.string(),
    point: v.union(v.null(), v.object({ lat: v.number(), lng: v.number() })),
  },
  returns: v.null(),
  handler: async (ctx, { tripId, query, point }) => {
    await ctx.db.insert("places", { query, lat: point?.lat, lng: point?.lng });
    const trip = await ctx.db.get(tripId);
    // The organizer may have changed it meanwhile.
    if (trip?.destination && keyOf(trip.destination) === query && point) {
      await ctx.db.patch(tripId, point);
    }
    return null;
  },
});
