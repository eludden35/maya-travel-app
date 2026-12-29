import { v } from "convex/values";

import type { Id } from "./_generated/dataModel";
import { mutation, type MutationCtx, type QueryCtx } from "./_generated/server";
import { currentUserId, profileOf } from "./lib/auth";
import { consumeRateLimit } from "./lib/rateLimit";
import { charLength, hasControlChars, isTripDate, trimLine } from "./lib/text";
import { membership, normalizeId } from "./lib/trips";

/**
 * Flights (ADR 0008): how each person gets to the trip and home again.
 *
 * Planners suggest where and when to land; each member adds their own flight,
 * or says they're getting there another way. Nobody's flight is anyone
 * else's to set, and the target is a suggestion: landing outside it is
 * allowed and simply shown. Members only. Jettison books nothing.
 */

const AIRPORT = /^[A-Z]{3}$/;
const TIME = /^([01]\d|2[0-3]):[0-5]\d$/;
const FLIGHT_NO = /^[A-Z0-9]{2,3} ?\d{1,4}[A-Z]?$/;
const NOTE_MAX = 200;

const optionalText = v.optional(v.union(v.string(), v.null()));
const airport = (raw: string | null | undefined) => trimLine(raw).toUpperCase();

/** A trip's flights as its members see them: the target, and one row per person and direction. */
export async function flightBoard(ctx: QueryCtx, tripId: Id<"trips">, onTrip: Set<string>) {
  const target = await ctx.db
    .query("flightTargets")
    .withIndex("by_trip", (q) => q.eq("tripId", tripId))
    .first();
  const rows = await ctx.db
    .query("flights")
    .withIndex("by_trip_user", (q) => q.eq("tripId", tripId))
    .take(2000);
  return {
    target: target
      ? {
          airport: target.airport,
          arrive_date: target.arriveDate ?? null,
          arrive_from: target.arriveFrom ?? null,
          arrive_to: target.arriveTo ?? null,
          depart_date: target.departDate ?? null,
        }
      : null,
    rows: rows
      .filter((row) => onTrip.has(row.userId))
      .map((row) => ({
        user_id: row.userId as string,
        direction: row.direction,
        own: row.own,
        from: row.from ?? null,
        to: row.to ?? null,
        date: row.date ?? null,
        time: row.time ?? null,
        flight_no: row.flightNo ?? null,
        note: row.note ?? null,
      })),
  };
}

async function seat(ctx: MutationCtx, rawTripId: string) {
  const userId = await currentUserId(ctx);
  if (userId === null) return "unauthorized" as const;
  const tripId = normalizeId(ctx, "trips", rawTripId);
  const row = tripId ? await membership(ctx, tripId, userId) : null;
  if (tripId === null || row === null) return "not_found" as const;
  return { userId, tripId, canLock: row.role !== "member" };
}

/**
 * Where and when everyone should try to land: the organizer and planners.
 * With no airport, the suggestion is cleared.
 */
export const setTarget = mutation({
  args: {
    tripId: v.string(),
    airport: optionalText,
    arriveDate: optionalText,
    arriveFrom: optionalText,
    arriveTo: optionalText,
    departDate: optionalText,
  },
  returns: v.string(),
  handler: async (ctx, args) => {
    const at = await seat(ctx, args.tripId);
    if (typeof at === "string") return at;
    if (!at.canLock) return "forbidden";
    const code = airport(args.airport);
    if (code !== "" && !AIRPORT.test(code)) return "invalid_airport";
    for (const date of [args.arriveDate, args.departDate]) if (date && !isTripDate(date)) return "invalid_dates";
    if (args.arriveDate && args.departDate && args.departDate < args.arriveDate) return "invalid_dates";
    for (const time of [args.arriveFrom, args.arriveTo]) if (time && !TIME.test(time)) return "invalid_time";
    if (args.arriveFrom && args.arriveTo && args.arriveTo < args.arriveFrom) return "invalid_time";
    if ((await consumeRateLimit(ctx, at.userId, "plan_write")) > 0) return "rate_limited";

    const existing = await ctx.db
      .query("flightTargets")
      .withIndex("by_trip", (q) => q.eq("tripId", at.tripId))
      .first();
    if (code === "") {
      if (existing) await ctx.db.delete(existing._id);
      return "ok";
    }
    const fields = {
      tripId: at.tripId,
      airport: code,
      arriveDate: args.arriveDate || undefined,
      arriveFrom: args.arriveFrom || undefined,
      arriveTo: args.arriveTo || undefined,
      departDate: args.departDate || undefined,
    };
    if (existing) await ctx.db.replace(existing._id, fields);
    else await ctx.db.insert("flightTargets", fields);
    return "ok";
  },
});

/**
 * Your own flight there or home, or that you're getting there another way.
 * One per direction; saving again replaces it. The airport you fly out of is
 * remembered for your next trip.
 */
export const saveFlight = mutation({
  args: {
    tripId: v.string(),
    direction: v.union(v.literal("arrive"), v.literal("depart")),
    own: v.boolean(),
    from: optionalText,
    to: optionalText,
    date: optionalText,
    time: optionalText,
    flightNo: optionalText,
    note: optionalText,
  },
  returns: v.string(),
  handler: async (ctx, args) => {
    const at = await seat(ctx, args.tripId);
    if (typeof at === "string") return at;
    const from = airport(args.from);
    const to = airport(args.to);
    const flightNo = trimLine(args.flightNo).toUpperCase();
    const note = trimLine(args.note);
    if (!args.own && (!AIRPORT.test(from) || !AIRPORT.test(to) || from === to)) return "invalid_airport";
    if (args.date && !isTripDate(args.date)) return "invalid_dates";
    if (!args.own && !args.date) return "invalid_dates";
    if (args.time && !TIME.test(args.time)) return "invalid_time";
    if (flightNo !== "" && !FLIGHT_NO.test(flightNo)) return "invalid_flight_no";
    if (charLength(note) > NOTE_MAX || hasControlChars(note)) return "invalid_note";
    if ((await consumeRateLimit(ctx, at.userId, "plan_write")) > 0) return "rate_limited";

    const mine = await ctx.db
      .query("flights")
      .withIndex("by_trip_user", (q) => q.eq("tripId", at.tripId).eq("userId", at.userId))
      .take(10);
    for (const row of mine) if (row.direction === args.direction) await ctx.db.delete(row._id);
    await ctx.db.insert("flights", {
      tripId: at.tripId,
      userId: at.userId,
      direction: args.direction,
      own: args.own,
      // Someone going their own way has no flight details to keep.
      ...(args.own
        ? {}
        : { from, to, date: args.date || undefined, time: args.time || undefined, flightNo: flightNo || undefined }),
      note: note || undefined,
    });
    if (!args.own) {
      const home = args.direction === "arrive" ? from : to;
      const profile = await profileOf(ctx, at.userId);
      if (profile && profile.homeAirport !== home) await ctx.db.patch(profile._id, { homeAirport: home });
    }
    return "ok";
  },
});

/** Take your own flight off the trip. */
export const removeFlight = mutation({
  args: { tripId: v.string(), direction: v.union(v.literal("arrive"), v.literal("depart")) },
  returns: v.string(),
  handler: async (ctx, args) => {
    const at = await seat(ctx, args.tripId);
    if (typeof at === "string") return at;
    if ((await consumeRateLimit(ctx, at.userId, "plan_write")) > 0) return "rate_limited";
    const mine = await ctx.db
      .query("flights")
      .withIndex("by_trip_user", (q) => q.eq("tripId", at.tripId).eq("userId", at.userId))
      .take(10);
    for (const row of mine) if (row.direction === args.direction) await ctx.db.delete(row._id);
    return "ok";
  },
});
