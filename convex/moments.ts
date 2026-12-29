import { v } from "convex/values";

import type { Doc, Id } from "./_generated/dataModel";
import { mutation, query, type MutationCtx } from "./_generated/server";
import { currentUserId } from "./lib/auth";
import { consumeRateLimit } from "./lib/rateLimit";
import {
  charLength,
  cleanMultilineText,
  hasControlChars,
  isTripDate,
  isValidMultilineText,
  trimLine,
} from "./lib/text";
import { isTripMember, normalizeId } from "./lib/trips";

/**
 * A trip's itinerary: moments with a day, a time and a place, all but the
 * title optional. Members only, and any member can add, change or remove
 * one: the plan belongs to the group.
 */

const MAX_MOMENTS = 300;

const momentRow = v.object({
  id: v.string(),
  title: v.string(),
  date: v.union(v.string(), v.null()),
  time: v.union(v.string(), v.null()),
  place: v.union(v.string(), v.null()),
  note: v.union(v.string(), v.null()),
});

/** In order: by day, then time; undated ones last. */
export const list = query({
  args: { tripId: v.string() },
  returns: v.array(momentRow),
  handler: async (ctx, args) => {
    const userId = await currentUserId(ctx);
    const tripId = normalizeId(ctx, "trips", args.tripId);
    if (tripId === null || !(await isTripMember(ctx, tripId, userId))) return [];
    const moments = await ctx.db
      .query("tripMoments")
      .withIndex("by_trip", (q) => q.eq("tripId", tripId))
      .take(MAX_MOMENTS);
    const key = (m: Doc<"tripMoments">) => `${m.date ?? "9999"} ${m.time ?? "99"}`;
    return moments
      .sort((a, b) => key(a).localeCompare(key(b)) || a._creationTime - b._creationTime)
      .map((m) => ({
        id: m._id as string,
        title: m.title,
        date: m.date ?? null,
        time: m.time ?? null,
        place: m.place ?? null,
        note: m.note ?? null,
      }));
  },
});

/** Add a moment, or change one when `momentId` is given. */
export const save = mutation({
  args: {
    tripId: v.string(),
    momentId: v.optional(v.union(v.string(), v.null())),
    title: v.string(),
    date: v.optional(v.union(v.string(), v.null())),
    time: v.optional(v.union(v.string(), v.null())),
    place: v.optional(v.union(v.string(), v.null())),
    note: v.optional(v.union(v.string(), v.null())),
  },
  returns: v.string(),
  handler: async (ctx, args) => {
    const userId = await currentUserId(ctx);
    if (userId === null) return "unauthorized";
    const tripId = normalizeId(ctx, "trips", args.tripId);
    if (tripId === null || !(await isTripMember(ctx, tripId, userId))) return "not_found";
    const title = trimLine(args.title);
    const place = trimLine(args.place);
    const note = cleanMultilineText(args.note);
    if (charLength(title) < 1 || charLength(title) > 80 || hasControlChars(title)) return "invalid_title";
    if (charLength(place) > 80 || hasControlChars(place)) return "invalid_place";
    if (note && !isValidMultilineText(note, 500)) return "invalid_note";
    if (args.date && !isTripDate(args.date)) return "invalid_date";
    if (args.time && !/^([01]\d|2[0-3]):[0-5]\d$/.test(args.time)) return "invalid_time";
    // A time without a day would sort nowhere sensible.
    if (args.time && !args.date) return "invalid_time";
    const fields = {
      title,
      date: args.date || undefined,
      time: args.time || undefined,
      place: place || undefined,
      note: note || undefined,
    };
    if (args.momentId) {
      const moment = await momentIn(ctx, tripId, args.momentId);
      if (moment === null) return "moment_not_found";
      if ((await consumeRateLimit(ctx, userId, "trip_write")) > 0) return "rate_limited";
      await ctx.db.patch(moment._id, fields);
      return "ok";
    }
    const existing = await ctx.db
      .query("tripMoments")
      .withIndex("by_trip", (q) => q.eq("tripId", tripId))
      .take(MAX_MOMENTS);
    if (existing.length >= MAX_MOMENTS) return "too_many";
    if ((await consumeRateLimit(ctx, userId, "trip_write")) > 0) return "rate_limited";
    await ctx.db.insert("tripMoments", { tripId, createdBy: userId, ...fields });
    return "ok";
  },
});

/** Remove a moment. Posts tagged to it stay, untagged. */
export const remove = mutation({
  args: { tripId: v.string(), momentId: v.string() },
  returns: v.string(),
  handler: async (ctx, args) => {
    const userId = await currentUserId(ctx);
    if (userId === null) return "unauthorized";
    const tripId = normalizeId(ctx, "trips", args.tripId);
    if (tripId === null || !(await isTripMember(ctx, tripId, userId))) return "not_found";
    const moment = await momentIn(ctx, tripId, args.momentId);
    if (moment === null) return "moment_not_found";
    if ((await consumeRateLimit(ctx, userId, "trip_write")) > 0) return "rate_limited";
    await ctx.db.delete(moment._id);
    return "ok";
  },
});

async function momentIn(ctx: MutationCtx, tripId: Id<"trips">, rawId: string) {
  const momentId = normalizeId(ctx, "tripMoments", rawId);
  const moment = momentId ? await ctx.db.get(momentId) : null;
  return moment?.tripId === tripId ? moment : null;
}
