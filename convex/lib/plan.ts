import type { Doc, Id } from "../_generated/dataModel";
import type { MutationCtx } from "../_generated/server";

/** Trip planning (ADR 0008): what the plan's functions share. */

export type PlanLevel = Doc<"planAnswers">["level"];

export type Tally = {
  id: string;
  /** Whole-group price, or `null` when nobody entered one. */
  price: number | null;
  love: number;
  fine: number;
  no: number;
};

const support = (o: Tally) => o.love * 2 + o.fine - o.no * 2;

/**
 * The option the group leans to: most support, then fewest objections, then
 * cheapest, then first added. `null` until an option has more support than
 * objections, so the app never pushes something people said no to.
 */
export function suggestedPick(options: readonly Tally[]): string | null {
  const ranked = options
    .map((option, order) => ({ option, order }))
    .sort(
      (a, b) =>
        support(b.option) - support(a.option) ||
        a.option.no - b.option.no ||
        (a.option.price ?? Infinity) - (b.option.price ?? Infinity) ||
        a.order - b.order,
    );
  const best = ranked[0]?.option;
  return best && support(best) > 0 ? best.id : null;
}

export async function deleteOption(ctx: MutationCtx, option: Doc<"planOptions">) {
  for (const answer of await ctx.db
    .query("planAnswers")
    .withIndex("by_option_user", (q) => q.eq("optionId", option._id))
    .take(1000)) {
    await ctx.db.delete(answer._id);
  }
  if (option.previewStorageId) await ctx.storage.delete(option.previewStorageId);
  await ctx.db.delete(option._id);
}

/** A decision with its options, answers and opt-outs. Itinerary items and expenses it made stay. */
export async function deleteDecision(ctx: MutationCtx, decision: Doc<"planDecisions">) {
  for (const option of await ctx.db
    .query("planOptions")
    .withIndex("by_decision", (q) => q.eq("decisionId", decision._id))
    .take(500)) {
    await deleteOption(ctx, option);
  }
  for (const out of await ctx.db
    .query("planOptOuts")
    .withIndex("by_decision_user", (q) => q.eq("decisionId", decision._id))
    .take(1000)) {
    await ctx.db.delete(out._id);
  }
  await ctx.db.delete(decision._id);
}

export async function deleteTripPlan(ctx: MutationCtx, tripId: Id<"trips">) {
  for (const decision of await ctx.db
    .query("planDecisions")
    .withIndex("by_trip", (q) => q.eq("tripId", tripId))
    .take(200)) {
    await deleteDecision(ctx, decision);
  }
  for (const flight of await ctx.db
    .query("flights")
    .withIndex("by_trip_user", (q) => q.eq("tripId", tripId))
    .take(2000)) {
    await ctx.db.delete(flight._id);
  }
  for (const target of await ctx.db
    .query("flightTargets")
    .withIndex("by_trip", (q) => q.eq("tripId", tripId))
    .take(10)) {
    await ctx.db.delete(target._id);
  }
}
