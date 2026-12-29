import { getAuthUserId } from "@convex-dev/auth/server";
import { v } from "convex/values";

import { internal } from "./_generated/api";
import type { Doc, Id } from "./_generated/dataModel";
import {
  action,
  internalMutation,
  mutation,
  query,
  type ActionCtx,
  type MutationCtx,
  type QueryCtx,
} from "./_generated/server";
import { currentUserId, profileOf } from "./lib/auth";
import { flightBoard } from "./flights";
import { imageUrl } from "./lib/media";
import { notify } from "./lib/notify";
import { deleteDecision, deleteOption, suggestedPick, type PlanLevel } from "./lib/plan";
import { consumeRateLimit } from "./lib/rateLimit";
import {
  charLength,
  cleanMultilineText,
  hasControlChars,
  isAmount,
  isTripDate,
  isValidMultilineText,
  trimLine,
} from "./lib/text";
import { membership, normalizeId, tripMemberRows } from "./lib/trips";
import { recordEqualExpense } from "./money";
import { planKind, planLevel, transportMode } from "./schema";

/**
 * Planning a trip together (ADR 0008). A decision is one question, such as
 * where to stay. Any member adds options and says what they'd prefer; the
 * organizer and the planners they name lock one in. Locking forces nobody:
 * each person goes with the plan unless they say they're doing their own
 * thing, and then they're left out of that decision's cost.
 *
 * Members only, on every trip visibility, like money.
 */

type Ctx = QueryCtx | MutationCtx;

const MAX_DECISIONS = 40;
const MAX_OPTIONS = 40;
const MAX_IDEAS = 120;
const TITLE_MAX = 80;
const NOTE_MAX = 500;
const TIME_SHAPE = /^([01]\d|2[0-3]):[0-5]\d$/;

/** The caller's place on a trip, or why they have none. */
async function seat(ctx: Ctx, tripId: Id<"trips"> | null) {
  const userId = await currentUserId(ctx);
  if (userId === null) return "unauthorized" as const;
  const row = tripId ? await membership(ctx, tripId, userId) : null;
  if (tripId === null || row === null) return "not_found" as const;
  return { userId, tripId, canLock: row.role !== "member", isOrganizer: row.role === "organizer" };
}

async function seatAtDecision(ctx: Ctx, rawId: string) {
  const id = normalizeId(ctx, "planDecisions", rawId);
  const decision = id ? await ctx.db.get(id) : null;
  const at = await seat(ctx, decision?.tripId ?? null);
  return typeof at === "string" || decision === null ? (at as "unauthorized" | "not_found") : { ...at, decision };
}

async function seatAtOption(ctx: Ctx, rawId: string) {
  const id = normalizeId(ctx, "planOptions", rawId);
  const option = id ? await ctx.db.get(id) : null;
  if (option === null) return ((await currentUserId(ctx)) === null ? "unauthorized" : "not_found") as "unauthorized" | "not_found";
  const at = await seatAtDecision(ctx, option.decisionId);
  return typeof at === "string" ? at : { ...at, option };
}

async function optionsOf(ctx: Ctx, decisionId: Id<"planDecisions">): Promise<Doc<"planOptions">[]> {
  return await ctx.db
    .query("planOptions")
    .withIndex("by_decision", (q) => q.eq("decisionId", decisionId))
    .take(MAX_IDEAS);
}

async function optOutsOf(ctx: Ctx, decisionId: Id<"planDecisions">) {
  return await ctx.db
    .query("planOptOuts")
    .withIndex("by_decision_user", (q) => q.eq("decisionId", decisionId))
    .take(1000);
}

const KIND_ORDER = { stay: 0, transport: 1, activity: 2 } as const;

/** Everything on a trip's plan, for a member. `null` for anyone else. */
export const board = query({
  args: { tripId: v.string() },
  returns: v.any(),
  handler: async (ctx, args) => {
    const at = await seat(ctx, normalizeId(ctx, "trips", args.tripId));
    if (typeof at === "string") return null;
    const trip = await ctx.db.get(at.tripId);
    if (trip === null) return null;

    const rows = await tripMemberRows(ctx, at.tripId);
    const members = [];
    for (const row of rows.sort((a, b) => a.joinedAt - b.joinedAt)) {
      const profile = await profileOf(ctx, row.userId);
      if (profile === null) continue;
      members.push({
        id: row.userId as string,
        handle: profile.handle,
        display_name: profile.displayName,
        avatar_url: await imageUrl(ctx, profile.avatarImageId),
        role: row.role,
      });
    }
    const onTrip = new Set(members.map((m) => m.id));

    const decisions = [];
    const found = await ctx.db
      .query("planDecisions")
      .withIndex("by_trip", (q) => q.eq("tripId", at.tripId))
      .take(MAX_DECISIONS);
    found.sort(
      (a, b) =>
        KIND_ORDER[a.kind] - KIND_ORDER[b.kind] ||
        (a.startDate ?? "9999").localeCompare(b.startDate ?? "9999") ||
        a._creationTime - b._creationTime,
    );
    for (const decision of found) {
      const answers = await ctx.db
        .query("planAnswers")
        .withIndex("by_decision", (q) => q.eq("decisionId", decision._id))
        .take(5000);
      const options = [];
      for (const option of await optionsOf(ctx, decision._id)) {
        const by = (level: PlanLevel) =>
          answers
            .filter((a) => a.optionId === option._id && a.level === level && onTrip.has(a.userId))
            .map((a) => a.userId as string);
        options.push({
          id: option._id as string,
          title: option.title,
          url: option.url ?? null,
          image_url: option.previewStorageId ? await ctx.storage.getUrl(option.previewStorageId) : null,
          price: option.price ?? null,
          note: option.note ?? null,
          added_by: option.addedBy && onTrip.has(option.addedBy) ? (option.addedBy as string) : null,
          suggested: option.suggested === true,
          mode: option.mode ?? null,
          seats: option.seats ?? null,
          driver_id: option.driverId && onTrip.has(option.driverId) ? (option.driverId as string) : null,
          date: option.date ?? null,
          time: option.time ?? null,
          place: option.place ?? null,
          on_itinerary: option.momentId !== undefined && (await ctx.db.get(option.momentId)) !== null,
          answers: { love: by("love"), fine: by("fine"), no: by("no") },
        });
      }
      const expense = decision.expenseId ? await ctx.db.get(decision.expenseId) : null;
      decisions.push({
        id: decision._id as string,
        kind: decision.kind,
        title: decision.title,
        start_date: decision.startDate ?? null,
        end_date: decision.endDate ?? null,
        decide_by: decision.decideBy ?? null,
        status: decision.status,
        chosen_option_id: (decision.chosenOptionId as string | undefined) ?? null,
        suggested_option_id:
          decision.status === "open" && decision.kind !== "activity"
            ? suggestedPick(
                options.map((o) => ({
                  id: o.id,
                  price: o.price,
                  love: o.answers.love.length,
                  fine: o.answers.fine.length,
                  no: o.answers.no.length,
                })),
              )
            : null,
        cost_split: expense !== null && expense.deletedAt === undefined,
        out: (await optOutsOf(ctx, decision._id))
          .filter((o) => onTrip.has(o.userId))
          .map((o) => ({ user_id: o.userId as string, note: o.note ?? null })),
        options,
      });
    }
    return {
      viewer: {
        id: at.userId as string,
        can_lock: at.canLock,
        is_organizer: at.isOrganizer,
        // Starter ideas need a key the founder adds; without one the button isn't shown.
        can_suggest: at.canLock && Boolean(process.env.ANTHROPIC_API_KEY) && Boolean(trip.destination),
        home_airport: (await profileOf(ctx, at.userId))?.homeAirport ?? null,
      },
      currency: trip.currency,
      trip: { start_date: trip.startDate ?? null, end_date: trip.endDate ?? null, destination: trip.destination ?? null },
      members,
      decisions,
      flights: await flightBoard(ctx, at.tripId, onTrip),
    };
  },
});

const optionalText = v.optional(v.union(v.string(), v.null()));
const optionalNumber = v.optional(v.union(v.number(), v.null()));

function datesProblem(args: { startDate?: string | null; endDate?: string | null; decideBy?: string | null }) {
  for (const date of [args.startDate, args.endDate, args.decideBy]) {
    if (date && !isTripDate(date)) return "invalid_dates";
  }
  if (args.startDate && args.endDate && args.endDate < args.startDate) return "invalid_dates";
  return null;
}

const titleProblem = (title: string) =>
  charLength(title) < 1 || charLength(title) > TITLE_MAX || hasControlChars(title) ? "invalid_title" : null;

/** Open a decision. Planners only; everyone else on the trip is told. */
export const createDecision = mutation({
  args: {
    tripId: v.string(),
    kind: planKind,
    title: v.string(),
    startDate: optionalText,
    endDate: optionalText,
    decideBy: optionalText,
  },
  returns: v.object({ status: v.string(), id: v.union(v.string(), v.null()) }),
  handler: async (ctx, args) => {
    const fail = (status: string) => ({ status, id: null });
    const at = await seat(ctx, normalizeId(ctx, "trips", args.tripId));
    if (typeof at === "string") return fail(at);
    if (!at.canLock || args.kind === "activity") return fail("forbidden");
    const title = trimLine(args.title);
    const problem = titleProblem(title) ?? datesProblem(args);
    if (problem) return fail(problem);
    const existing = await ctx.db
      .query("planDecisions")
      .withIndex("by_trip", (q) => q.eq("tripId", at.tripId))
      .take(MAX_DECISIONS);
    if (existing.length >= MAX_DECISIONS) return fail("too_many");
    if ((await consumeRateLimit(ctx, at.userId, "plan_write")) > 0) return fail("rate_limited");
    const id = await ctx.db.insert("planDecisions", {
      tripId: at.tripId,
      kind: args.kind,
      title,
      startDate: args.startDate || undefined,
      endDate: args.endDate || undefined,
      decideBy: args.decideBy || undefined,
      status: "open",
      createdBy: at.userId,
    });
    for (const member of await tripMemberRows(ctx, at.tripId)) {
      await notify(ctx, { userId: member.userId, kind: "plan_opened", actorId: at.userId, tripId: at.tripId });
    }
    return { status: "ok", id };
  },
});

export const updateDecision = mutation({
  args: {
    decisionId: v.string(),
    title: v.string(),
    startDate: optionalText,
    endDate: optionalText,
    decideBy: optionalText,
  },
  returns: v.string(),
  handler: async (ctx, args) => {
    const at = await seatAtDecision(ctx, args.decisionId);
    if (typeof at === "string") return at;
    if (!at.canLock) return "forbidden";
    const title = trimLine(args.title);
    const problem = titleProblem(title) ?? datesProblem(args);
    if (problem) return problem;
    if ((await consumeRateLimit(ctx, at.userId, "plan_write")) > 0) return "rate_limited";
    await ctx.db.patch(at.decision._id, {
      title,
      startDate: args.startDate || undefined,
      endDate: args.endDate || undefined,
      decideBy: args.decideBy || undefined,
      // A new date earns a new reminder.
      nudgedAt: args.decideBy === at.decision.decideBy ? at.decision.nudgedAt : undefined,
    });
    return "ok";
  },
});

/** How long before a decide-by date the people who haven't answered hear about it. */
const NUDGE_DAYS = 2;

/**
 * Once per decision, as its decide-by date comes up, tell the members who
 * haven't answered anything on it. Run hourly by `crons.ts`. A decision with
 * nothing to answer yet waits for its first option.
 */
export const nudge = internalMutation({
  args: {},
  returns: v.number(),
  handler: async (ctx) => {
    const soon = new Date(Date.now() + NUDGE_DAYS * 86_400_000).toISOString().slice(0, 10);
    const due = await ctx.db
      .query("planDecisions")
      .withIndex("by_status_decideBy", (q) => q.eq("status", "open").gt("decideBy", "").lte("decideBy", soon))
      .take(200);
    let told = 0;
    for (const decision of due) {
      if (decision.nudgedAt !== undefined) continue;
      if ((await optionsOf(ctx, decision._id)).length === 0) continue;
      const answers = await ctx.db
        .query("planAnswers")
        .withIndex("by_decision", (q) => q.eq("decisionId", decision._id))
        .take(5000);
      const answered = new Set(answers.map((a) => a.userId as string));
      for (const member of await tripMemberRows(ctx, decision.tripId)) {
        if (answered.has(member.userId) || member.userId === decision.createdBy) continue;
        await notify(ctx, { userId: member.userId, kind: "plan_nudge", actorId: decision.createdBy, tripId: decision.tripId });
        told++;
      }
      await ctx.db.patch(decision._id, { nudgedAt: Date.now() });
    }
    return told;
  },
});

/** Remove a decision and its options. What it put on the itinerary or the ledger stays. */
export const removeDecision = mutation({
  args: { decisionId: v.string() },
  returns: v.string(),
  handler: async (ctx, args) => {
    const at = await seatAtDecision(ctx, args.decisionId);
    if (typeof at === "string") return at;
    if (!at.canLock) return "forbidden";
    if ((await consumeRateLimit(ctx, at.userId, "plan_write")) > 0) return "rate_limited";
    await deleteDecision(ctx, at.decision);
    return "ok";
  },
});

const optionInput = {
  title: v.string(),
  url: optionalText,
  price: optionalNumber,
  note: optionalText,
  mode: v.optional(v.union(transportMode, v.null())),
  seats: optionalNumber,
  driverId: optionalText,
  date: optionalText,
  time: optionalText,
  place: optionalText,
};

type OptionInput = {
  title: string;
  url?: string | null;
  price?: number | null;
  note?: string | null;
  mode?: Doc<"planOptions">["mode"] | null;
  seats?: number | null;
  driverId?: string | null;
  date?: string | null;
  time?: string | null;
  place?: string | null;
};

/** A web link people can open: http or https, nothing else. */
function webLink(raw: string | null | undefined): string | null | "invalid" {
  const text = trimLine(raw);
  if (!text) return null;
  if (text.length > 2000) return "invalid";
  try {
    const url = new URL(text);
    return url.protocol === "https:" || url.protocol === "http:" ? url.href : "invalid";
  } catch {
    return "invalid";
  }
}

/** The stored fields of an option, or the status that refuses it. */
async function optionFields(ctx: MutationCtx, tripId: Id<"trips">, args: OptionInput) {
  const title = trimLine(args.title);
  const place = trimLine(args.place);
  const note = cleanMultilineText(args.note);
  const url = webLink(args.url);
  if (titleProblem(title)) return "invalid_title";
  if (url === "invalid") return "invalid_url";
  if (args.price != null && !isAmount(args.price, 1)) return "invalid_price";
  if (note && !isValidMultilineText(note, NOTE_MAX)) return "invalid_note";
  if (charLength(place) > TITLE_MAX || hasControlChars(place)) return "invalid_place";
  if (args.seats != null && !(Number.isInteger(args.seats) && args.seats >= 1 && args.seats <= 60)) {
    return "invalid_seats";
  }
  if (args.date && !isTripDate(args.date)) return "invalid_dates";
  if (args.time && (!TIME_SHAPE.test(args.time) || !args.date)) return "invalid_time";
  const driverId = normalizeId(ctx, "users", args.driverId);
  if (args.driverId && (driverId === null || (await membership(ctx, tripId, driverId)) === null)) {
    return "not_a_member";
  }
  return {
    title,
    url: url ?? undefined,
    price: args.price ?? undefined,
    note: note || undefined,
    mode: args.mode ?? undefined,
    seats: args.seats ?? undefined,
    driverId: driverId ?? undefined,
    date: args.date || undefined,
    time: args.time || undefined,
    place: place || undefined,
  };
}

/** The trip's one board of things to do, made the first time someone has an idea. */
async function ideaBoard(ctx: MutationCtx, tripId: Id<"trips">, userId: Id<"users">) {
  const decisions = await ctx.db
    .query("planDecisions")
    .withIndex("by_trip", (q) => q.eq("tripId", tripId))
    .take(MAX_DECISIONS + 1);
  const existing = decisions.find((d) => d.kind === "activity");
  if (existing) return existing;
  const id = await ctx.db.insert("planDecisions", {
    tripId,
    kind: "activity",
    title: "Things to do",
    status: "open",
    createdBy: userId,
  });
  return (await ctx.db.get(id))!;
}

/**
 * Add an option to a decision; any member can. With `tripId` and no
 * decision, it's an idea for the trip's things-to-do board.
 */
export const addOption = mutation({
  args: {
    decisionId: v.optional(v.union(v.string(), v.null())),
    tripId: v.optional(v.union(v.string(), v.null())),
    previewId: optionalText,
    ...optionInput,
  },
  returns: v.object({ status: v.string(), id: v.union(v.string(), v.null()) }),
  handler: async (ctx, args) => {
    const fail = (status: string) => ({ status, id: null });
    const atDecision = args.decisionId ? await seatAtDecision(ctx, args.decisionId) : null;
    const at = atDecision ?? (await seat(ctx, normalizeId(ctx, "trips", args.tripId)));
    if (typeof at === "string") return fail(at);
    const fields = await optionFields(ctx, at.tripId, args);
    if (typeof fields === "string") return fail(fields);
    const decision =
      atDecision !== null && typeof atDecision !== "string"
        ? atDecision.decision
        : await ideaBoard(ctx, at.tripId, at.userId);
    const existing = await optionsOf(ctx, decision._id);
    if (existing.length >= (decision.kind === "activity" ? MAX_IDEAS : MAX_OPTIONS)) return fail("too_many");
    if ((await consumeRateLimit(ctx, at.userId, "plan_write")) > 0) return fail("rate_limited");

    // The picture read from the link, if the caller looked one up.
    const previewId = normalizeId(ctx, "linkPreviews", args.previewId);
    const preview = previewId ? await ctx.db.get(previewId) : null;
    const mine = preview !== null && preview.userId === at.userId ? preview : null;
    if (mine) await ctx.db.delete(mine._id);
    const id = await ctx.db.insert("planOptions", {
      decisionId: decision._id,
      tripId: at.tripId,
      addedBy: at.userId,
      previewStorageId: mine?.storageId,
      ...fields,
    });
    return { status: "ok", id };
  },
});

/** Change an option: whoever added it, or a planner. */
export const updateOption = mutation({
  args: { optionId: v.string(), ...optionInput },
  returns: v.string(),
  handler: async (ctx, args) => {
    const at = await seatAtOption(ctx, args.optionId);
    if (typeof at === "string") return at;
    if (!at.canLock && at.option.addedBy !== at.userId) return "forbidden";
    const fields = await optionFields(ctx, at.tripId, args);
    if (typeof fields === "string") return fields;
    if ((await consumeRateLimit(ctx, at.userId, "plan_write")) > 0) return "rate_limited";
    await ctx.db.patch(at.option._id, fields);
    return "ok";
  },
});

/** Remove an option: whoever added it, or a planner. Not the one that's locked in. */
export const removeOption = mutation({
  args: { optionId: v.string() },
  returns: v.string(),
  handler: async (ctx, args) => {
    const at = await seatAtOption(ctx, args.optionId);
    if (typeof at === "string") return at;
    if (!at.canLock && at.option.addedBy !== at.userId) return "forbidden";
    if (at.decision.chosenOptionId === at.option._id) return "locked_in";
    if ((await consumeRateLimit(ctx, at.userId, "plan_write")) > 0) return "rate_limited";
    // An idea that was on the itinerary comes off it; a locked decision's item is the decision's.
    if (at.decision.kind === "activity") await dropMoment(ctx, at.option.momentId);
    await deleteOption(ctx, at.option);
    return "ok";
  },
});

/**
 * Put an idea on the itinerary: the organizer and planners. It forces
 * nobody; the itinerary item is where the people who are in will be.
 * Planning it again moves it.
 */
export const planIdea = mutation({
  args: { optionId: v.string(), date: v.string(), time: optionalText },
  returns: v.string(),
  handler: async (ctx, args) => {
    const at = await seatAtOption(ctx, args.optionId);
    if (typeof at === "string") return at;
    if (!at.canLock || at.decision.kind !== "activity") return "forbidden";
    if (!isTripDate(args.date)) return "invalid_dates";
    if (args.time && !TIME_SHAPE.test(args.time)) return "invalid_time";
    if ((await consumeRateLimit(ctx, at.userId, "plan_write")) > 0) return "rate_limited";
    await dropMoment(ctx, at.option.momentId);
    const momentId = await ctx.db.insert("tripMoments", {
      tripId: at.tripId,
      createdBy: at.userId,
      title: at.option.title.slice(0, TITLE_MAX),
      date: args.date,
      time: args.time || undefined,
      place: at.option.place,
    });
    await ctx.db.patch(at.option._id, { date: args.date, time: args.time || undefined, momentId });
    return "ok";
  },
});

/** Take an idea back off the itinerary. It stays on the board with its answers. */
export const unplanIdea = mutation({
  args: { optionId: v.string() },
  returns: v.string(),
  handler: async (ctx, args) => {
    const at = await seatAtOption(ctx, args.optionId);
    if (typeof at === "string") return at;
    if (!at.canLock || at.decision.kind !== "activity") return "forbidden";
    if ((await consumeRateLimit(ctx, at.userId, "plan_write")) > 0) return "rate_limited";
    await dropMoment(ctx, at.option.momentId);
    await ctx.db.patch(at.option._id, { date: undefined, time: undefined, momentId: undefined });
    return "ok";
  },
});

/** Say what you think of an option, or take it back with `null`. */
export const answer = mutation({
  args: { optionId: v.string(), level: v.union(planLevel, v.null()) },
  returns: v.string(),
  handler: async (ctx, args) => {
    const at = await seatAtOption(ctx, args.optionId);
    if (typeof at === "string") return at;
    if ((await consumeRateLimit(ctx, at.userId, "plan_answer")) > 0) return "rate_limited";
    const mine = await ctx.db
      .query("planAnswers")
      .withIndex("by_option_user", (q) => q.eq("optionId", at.option._id).eq("userId", at.userId))
      .unique();
    if (args.level === null) {
      if (mine) await ctx.db.delete(mine._id);
    } else if (mine) {
      await ctx.db.patch(mine._id, { level: args.level });
    } else {
      await ctx.db.insert("planAnswers", {
        decisionId: at.decision._id,
        optionId: at.option._id,
        userId: at.userId,
        level: args.level,
      });
    }
    return "ok";
  },
});

/** Lock a decision on one option. It goes on the itinerary when it has a day. */
export const lock = mutation({
  args: { decisionId: v.string(), optionId: v.string() },
  returns: v.string(),
  handler: async (ctx, args) => {
    const at = await seatAtDecision(ctx, args.decisionId);
    if (typeof at === "string") return at;
    if (!at.canLock || at.decision.kind === "activity") return "forbidden";
    const optionId = normalizeId(ctx, "planOptions", args.optionId);
    const option = optionId ? await ctx.db.get(optionId) : null;
    if (option === null || option.decisionId !== at.decision._id) return "option_not_found";
    if (at.decision.status === "decided" && at.decision.chosenOptionId === option._id) return "ok";
    if ((await consumeRateLimit(ctx, at.userId, "plan_write")) > 0) return "rate_limited";

    await dropMoment(ctx, at.decision.momentId);
    const day = option.date ?? at.decision.startDate;
    const momentId = day
      ? await ctx.db.insert("tripMoments", {
          tripId: at.tripId,
          createdBy: at.userId,
          title: (at.decision.kind === "stay" ? `Stay: ${option.title}` : `${at.decision.title}: ${option.title}`).slice(0, TITLE_MAX),
          date: day,
          time: option.time,
          place: option.place,
        })
      : undefined;
    await ctx.db.patch(at.decision._id, {
      status: "decided",
      chosenOptionId: option._id,
      decidedBy: at.userId,
      decidedAt: Date.now(),
      momentId,
    });
    for (const member of await tripMemberRows(ctx, at.tripId)) {
      await notify(ctx, { userId: member.userId, kind: "plan_locked", actorId: at.userId, tripId: at.tripId });
    }
    return "ok";
  },
});

async function dropMoment(ctx: MutationCtx, momentId: Id<"tripMoments"> | undefined) {
  if (momentId && (await ctx.db.get(momentId))) await ctx.db.delete(momentId);
}

/** Open a locked decision again. Its itinerary item goes; an expense already split stays. */
export const reopen = mutation({
  args: { decisionId: v.string() },
  returns: v.string(),
  handler: async (ctx, args) => {
    const at = await seatAtDecision(ctx, args.decisionId);
    if (typeof at === "string") return at;
    if (!at.canLock) return "forbidden";
    if (at.decision.status === "open") return "ok";
    if ((await consumeRateLimit(ctx, at.userId, "plan_write")) > 0) return "rate_limited";
    await dropMoment(ctx, at.decision.momentId);
    await ctx.db.patch(at.decision._id, {
      status: "open",
      chosenOptionId: undefined,
      decidedBy: undefined,
      decidedAt: undefined,
      momentId: undefined,
    });
    return "ok";
  },
});

/** "Doing my own thing" on a decision, or back with the plan. Always the caller's own choice. */
export const setOut = mutation({
  args: { decisionId: v.string(), out: v.boolean(), note: optionalText },
  returns: v.string(),
  handler: async (ctx, args) => {
    const at = await seatAtDecision(ctx, args.decisionId);
    if (typeof at === "string") return at;
    if (at.decision.kind === "activity") return "forbidden";
    const note = trimLine(args.note);
    if (charLength(note) > 120 || hasControlChars(note)) return "invalid_note";
    if ((await consumeRateLimit(ctx, at.userId, "plan_answer")) > 0) return "rate_limited";
    const mine = await ctx.db
      .query("planOptOuts")
      .withIndex("by_decision_user", (q) => q.eq("decisionId", at.decision._id).eq("userId", at.userId))
      .unique();
    if (!args.out) {
      if (mine) await ctx.db.delete(mine._id);
    } else if (mine) {
      await ctx.db.patch(mine._id, { note: note || undefined });
    } else {
      await ctx.db.insert("planOptOuts", { decisionId: at.decision._id, userId: at.userId, note: note || undefined });
    }
    return "ok";
  },
});

/**
 * Turn a locked decision's price into an expense: the caller paid, and it's
 * split evenly among everyone going with the plan. Once per decision.
 */
export const splitCost = mutation({
  args: { decisionId: v.string() },
  returns: v.string(),
  handler: async (ctx, args) => {
    const at = await seatAtDecision(ctx, args.decisionId);
    if (typeof at === "string") return at;
    const option = at.decision.chosenOptionId ? await ctx.db.get(at.decision.chosenOptionId) : null;
    if (at.decision.status !== "decided" || option === null) return "not_decided";
    if (option.price === undefined) return "no_price";
    const earlier = at.decision.expenseId ? await ctx.db.get(at.decision.expenseId) : null;
    if (earlier !== null && earlier.deletedAt === undefined) return "already_split";
    const out = new Set((await optOutsOf(ctx, at.decision._id)).map((o) => o.userId));
    if (out.has(at.userId)) return "not_going";
    const memberIds = (await tripMemberRows(ctx, at.tripId)).map((m) => m.userId).filter((id) => !out.has(id));
    if ((await consumeRateLimit(ctx, at.userId, "expense_write")) > 0) return "rate_limited";
    const expenseId = await recordEqualExpense(ctx, {
      tripId: at.tripId,
      payerId: at.userId,
      description: `${at.decision.title}: ${option.title}`.slice(0, 120),
      amount: option.price,
      memberIds,
      createdBy: at.userId,
    });
    await ctx.db.patch(at.decision._id, { expenseId });
    return "ok";
  },
});

/** Name a member a planner, or take it back. The organizer only. */
export const setPlanner = mutation({
  args: { tripId: v.string(), userId: v.string(), on: v.boolean() },
  returns: v.string(),
  handler: async (ctx, args) => {
    const at = await seat(ctx, normalizeId(ctx, "trips", args.tripId));
    if (typeof at === "string") return at;
    if (!at.isOrganizer) return "forbidden";
    const row = await membership(ctx, at.tripId, normalizeId(ctx, "users", args.userId));
    if (row === null || row.role === "organizer") return "not_a_member";
    if ((await consumeRateLimit(ctx, at.userId, "trip_write")) > 0) return "rate_limited";
    await ctx.db.patch(row._id, { role: args.on ? "planner" : "member" });
    return "ok";
  },
});

// --- Link previews -------------------------------------------------------

const PREVIEW_AGENT = "Jettison link preview (https://github.com/eludden35/maya-travel-app)";
const PAGE_BYTES = 400_000;
const PICTURE_BYTES = 3_000_000;
const PICTURE_TYPES = ["image/jpeg", "image/png", "image/webp"];
const PREVIEW_KEPT_MS = 24 * 3600 * 1000;

/**
 * A public https address, or `null`. Refuses plain IP addresses, single-label
 * and internal-looking hosts: the reader must never be pointed at a private
 * network.
 */
export function publicUrl(raw: string): URL | null {
  let url: URL;
  try {
    url = new URL(raw.trim());
  } catch {
    return null;
  }
  const host = url.hostname.toLowerCase();
  if (url.protocol !== "https:" || url.username || url.password || (url.port && url.port !== "443")) return null;
  if (!host.includes(".") || host.startsWith("[") || /^[\d.]+$/.test(host)) return null;
  if (/(^|\.)(localhost|local|internal|lan|home|corp|test|invalid|onion)$/.test(host)) return null;
  return url;
}

/** Up to `max` bytes of a public page or picture; `null` if it can't be had. */
async function read(url: URL, max: number, cutShort: boolean) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 6000);
  try {
    const response = await fetch(url, {
      signal: controller.signal,
      headers: { "User-Agent": PREVIEW_AGENT, Accept: "text/html,image/*;q=0.9,*/*;q=0.5", "Accept-Language": "en" },
    });
    // A redirect has to end somewhere public too.
    if (!response.ok || !response.body || (response.url && publicUrl(response.url) === null)) return null;
    const reader = response.body.getReader();
    const chunks: Uint8Array[] = [];
    let size = 0;
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.length;
      chunks.push(value);
      if (size > max) {
        await reader.cancel();
        if (!cutShort) return null;
        break;
      }
    }
    const bytes = new Uint8Array(size);
    let at = 0;
    for (const chunk of chunks) {
      bytes.set(chunk, at);
      at += chunk.length;
    }
    return { bytes, type: (response.headers.get("content-type") ?? "").split(";")[0]!.trim().toLowerCase() };
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

const ENTITIES: Record<string, string> = { amp: "&", quot: '"', "#39": "'", "#x27": "'", lt: "<", gt: ">", nbsp: " " };
const plain = (text: string) =>
  text.replace(/&(amp|quot|#39|#x27|lt|gt|nbsp);/g, (_, name: string) => ENTITIES[name]!).replace(/\s+/g, " ").trim();

/** The content of a page's `<meta>` tag named `name`, either attribute order. */
function meta(html: string, name: string): string | null {
  const tag = new RegExp(`<meta[^>]+(?:property|name)=["']${name}["'][^>]*>`, "i").exec(html)?.[0];
  const content = tag ? /content=["']([^"']*)["']/i.exec(tag)?.[1] : undefined;
  return content ? plain(content) : null;
}

/** The title and picture a page offers for previews (pure, for tests). */
export function readPreview(html: string, pageUrl: URL): { title: string | null; picture: URL | null } {
  const title = meta(html, "og:title") ?? meta(html, "twitter:title") ?? plain(/<title[^>]*>([^<]*)</i.exec(html)?.[1] ?? "");
  const src = meta(html, "og:image") ?? meta(html, "og:image:secure_url") ?? meta(html, "twitter:image");
  let picture: URL | null = null;
  try {
    picture = src ? publicUrl(new URL(src, pageUrl).href) : null;
  } catch {
    picture = null;
  }
  return { title: title ? Array.from(title).slice(0, TITLE_MAX).join("") : null, picture };
}

/**
 * Read a pasted link's title and picture, so adding an option takes one
 * paste. The picture is copied into our own storage: people's browsers never
 * call the other site. Sites that refuse automated readers just give nothing.
 */
export const preview = action({
  args: { url: v.string() },
  returns: v.object({
    status: v.string(),
    preview_id: v.union(v.string(), v.null()),
    title: v.union(v.string(), v.null()),
    image_url: v.union(v.string(), v.null()),
  }),
  handler: async (ctx, args) => {
    const fail = (status: string) => ({ status, preview_id: null, title: null, image_url: null });
    const userId = await callerOf(ctx);
    if (userId === null) return fail("unauthorized");
    const url = publicUrl(args.url);
    if (url === null) return fail("invalid_url");
    if (!(await ctx.runMutation(internal.plan.chargePreview, { userId }))) return fail("rate_limited");

    const page = await read(url, PAGE_BYTES, true);
    if (page === null || !page.type.includes("html")) return fail("nothing_found");
    const found = readPreview(new TextDecoder().decode(page.bytes), url);
    const picture = found.picture ? await read(found.picture, PICTURE_BYTES, false) : null;
    const storageId =
      picture && PICTURE_TYPES.includes(picture.type)
        ? await ctx.storage.store(new Blob([picture.bytes as BlobPart], { type: picture.type }))
        : undefined;
    if (found.title === null && storageId === undefined) return fail("nothing_found");
    const previewId: string = await ctx.runMutation(internal.plan.savePreview, {
      userId,
      url: url.href,
      title: found.title ?? undefined,
      storageId,
    });
    return {
      status: "ok",
      preview_id: previewId,
      title: found.title,
      image_url: storageId ? await ctx.storage.getUrl(storageId) : null,
    };
  },
});

/**
 * Who is calling an action. The token names a session, not a user, so this
 * asks Convex Auth whose session it is, the same way queries and mutations do.
 */
export async function callerOf(ctx: ActionCtx): Promise<Id<"users"> | null> {
  // It only needs `auth` and `runQuery`, which an action has; the library's type is a release behind.
  return await getAuthUserId<"users">(ctx as unknown as QueryCtx);
}

export const chargePreview = internalMutation({
  args: { userId: v.id("users") },
  returns: v.boolean(),
  handler: async (ctx, { userId }) => (await consumeRateLimit(ctx, userId, "link_preview")) === 0,
});

export const savePreview = internalMutation({
  args: {
    userId: v.id("users"),
    url: v.string(),
    title: v.optional(v.string()),
    storageId: v.optional(v.id("_storage")),
  },
  returns: v.string(),
  handler: async (ctx, args) => await ctx.db.insert("linkPreviews", args),
});

/** Previews nobody turned into an option. */
export const sweepPreviews = internalMutation({
  args: {},
  returns: v.number(),
  handler: async (ctx) => {
    const stale = await ctx.db
      .query("linkPreviews")
      .withIndex("by_creation_time", (q) => q.lt("_creationTime", Date.now() - PREVIEW_KEPT_MS))
      .take(200);
    for (const row of stale) {
      if (row.storageId) await ctx.storage.delete(row.storageId);
      await ctx.db.delete(row._id);
    }
    return stale.length;
  },
});
