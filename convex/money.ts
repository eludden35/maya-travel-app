import { v } from "convex/values";

import type { Doc, Id } from "./_generated/dataModel";
import { mutation, query, type MutationCtx, type QueryCtx } from "./_generated/server";
import { currentUserId } from "./lib/auth";
import { notify } from "./lib/notify";
import { consumeRateLimit } from "./lib/rateLimit";
import { charLength, hasControlChars, isAmount, trimLine } from "./lib/text";
import {
  allAreMembers,
  isTripMember,
  iso,
  liveExpenses,
  normalizeId,
  tripMemberRows,
  tripNets,
  tripSettlements,
} from "./lib/trips";
import { expenseSplit } from "./schema";

/**
 * Expenses, shares, settlements and balances. Money hard rule (ADR 0002):
 * none of it is readable by anyone outside the trip, whatever the trip's
 * visibility. Every read here starts with a membership check.
 */

const expenseShape = v.object({
  id: v.string(),
  tripId: v.string(),
  payerId: v.string(),
  description: v.string(),
  amount: v.number(),
  split: expenseSplit,
  shares: v.array(v.object({ memberId: v.string(), amount: v.number() })),
  createdBy: v.union(v.string(), v.null()),
  createdAt: v.string(),
  updatedBy: v.union(v.string(), v.null()),
  updatedAt: v.string(),
});

async function toExpense(ctx: QueryCtx | MutationCtx, expense: Doc<"expenses">) {
  const shares = await ctx.db
    .query("expenseShares")
    .withIndex("by_expense", (q) => q.eq("expenseId", expense._id))
    .take(1000);
  return {
    id: expense._id as string,
    tripId: expense.tripId as string,
    payerId: expense.payerId as string,
    description: expense.description,
    amount: expense.amount,
    split: expense.split,
    shares: shares
      .map((s) => ({ memberId: s.memberId as string, amount: s.amount }))
      .sort((a, b) => (a.memberId < b.memberId ? -1 : a.memberId > b.memberId ? 1 : 0)),
    createdBy: (expense.createdBy as string | undefined) ?? null,
    createdAt: iso(expense._creationTime),
    updatedBy: (expense.updatedBy as string | undefined) ?? null,
    updatedAt: iso(expense.updatedAt),
  };
}

export const listExpenses = query({
  args: { tripId: v.string() },
  returns: v.array(expenseShape),
  handler: async (ctx, args) => {
    const userId = await currentUserId(ctx);
    const tripId = normalizeId(ctx, "trips", args.tripId);
    if (tripId === null || !(await isTripMember(ctx, tripId, userId))) return [];
    const expenses = await liveExpenses(ctx, tripId);
    return await Promise.all(expenses.map((e) => toExpense(ctx, e)));
  },
});

export const getExpense = query({
  args: { expenseId: v.string() },
  returns: v.union(expenseShape, v.null()),
  handler: async (ctx, args) => {
    const userId = await currentUserId(ctx);
    const expenseId = normalizeId(ctx, "expenses", args.expenseId);
    const expense = expenseId ? await ctx.db.get(expenseId) : null;
    if (
      expense === null ||
      expense.deletedAt !== undefined ||
      !(await isTripMember(ctx, expense.tripId, userId))
    ) {
      return null;
    }
    return await toExpense(ctx, expense);
  },
});

const expenseInput = {
  payerId: v.string(),
  description: v.string(),
  amount: v.number(),
  split: expenseSplit,
  memberIds: v.array(v.string()),
  amounts: v.optional(v.union(v.array(v.number()), v.null())),
};

type ExpenseInputArgs = {
  payerId: string;
  description: string;
  amount: number;
  split: "equal" | "exact";
  memberIds: string[];
  amounts?: number[] | null;
};

/** `private.expense_input_problem`. */
function expenseInputProblem(description: string, args: ExpenseInputArgs): string | null {
  const length = charLength(description);
  if (length < 1 || length > 120 || hasControlChars(description)) return "invalid_description";
  if (!isAmount(args.amount, 1)) return "invalid_amount";
  if (args.memberIds.length === 0 || new Set(args.memberIds).size !== args.memberIds.length) {
    return "invalid_shares";
  }
  if (args.split === "equal") {
    return args.amounts == null ? null : "invalid_shares";
  }
  const amounts = args.amounts;
  if (!amounts || amounts.length !== args.memberIds.length) return "invalid_shares";
  if (!amounts.every((a) => isAmount(a, 0))) return "invalid_shares";
  if (amounts.reduce((sum, a) => sum + a, 0) !== args.amount) return "shares_mismatch";
  return null;
}

/**
 * `private.equal_shares`: split `amount` evenly; the leftover cents go one
 * each to the payer first, then the others in id order.
 */
export function equalShares(
  amount: number,
  memberIds: readonly string[],
  payerId: string,
): { memberId: string; amount: number }[] {
  const n = memberIds.length;
  const base = Math.floor(amount / n);
  const extra = amount % n;
  const order = [...memberIds].sort((a, b) =>
    a === payerId ? -1 : b === payerId ? 1 : a < b ? -1 : a > b ? 1 : 0,
  );
  const bonus = new Set(order.slice(0, extra));
  return [...memberIds]
    .sort()
    .map((memberId) => ({ memberId, amount: base + (bonus.has(memberId) ? 1 : 0) }));
}

async function writeShares(
  ctx: MutationCtx,
  expenseId: Id<"expenses">,
  tripId: Id<"trips">,
  payerId: Id<"users">,
  args: ExpenseInputArgs,
  memberIds: Id<"users">[],
) {
  const shares =
    args.split === "equal"
      ? equalShares(args.amount, memberIds, payerId).map((s) => ({
          memberId: s.memberId as Id<"users">,
          amount: s.amount,
        }))
      : memberIds.map((memberId, i) => ({ memberId, amount: args.amounts![i]! }));
  // The invariant the SQL constraint trigger enforced.
  if (shares.reduce((sum, s) => sum + s.amount, 0) !== args.amount) {
    throw new Error("an expense's shares must add up to its amount");
  }
  for (const share of shares) {
    await ctx.db.insert("expenseShares", { expenseId, tripId, ...share });
  }
}

/**
 * An equal split written by another part of the app (a locked plan's cost).
 * The caller has checked that everyone is a member.
 */
export async function recordEqualExpense(
  ctx: MutationCtx,
  e: {
    tripId: Id<"trips">;
    payerId: Id<"users">;
    description: string;
    amount: number;
    memberIds: Id<"users">[];
    createdBy: Id<"users">;
  },
): Promise<Id<"expenses">> {
  const expenseId = await ctx.db.insert("expenses", {
    tripId: e.tripId,
    payerId: e.payerId,
    description: e.description,
    amount: e.amount,
    split: "equal",
    createdBy: e.createdBy,
    updatedAt: Date.now(),
  });
  const input = { payerId: e.payerId, description: e.description, amount: e.amount, split: "equal" as const, memberIds: e.memberIds };
  await writeShares(ctx, expenseId, e.tripId, e.payerId, input, e.memberIds);
  for (const personId of new Set([e.payerId, ...e.memberIds])) {
    await notify(ctx, { userId: personId, kind: "expense_added", actorId: e.createdBy, tripId: e.tripId });
  }
  return expenseId;
}

/** Normalized payer and members, or `null` if any id isn't a user id. */
function normalizePeople(ctx: MutationCtx, args: ExpenseInputArgs) {
  const payerId = normalizeId(ctx, "users", args.payerId);
  const memberIds = args.memberIds.map((id) => normalizeId(ctx, "users", id));
  if (payerId === null || memberIds.some((id) => id === null)) return null;
  return { payerId, memberIds: memberIds as Id<"users">[] };
}

export const createExpense = mutation({
  args: { tripId: v.string(), ...expenseInput },
  returns: v.object({ status: v.string(), expenseId: v.union(v.string(), v.null()) }),
  handler: async (ctx, args) => {
    const fail = (status: string) => ({ status, expenseId: null });
    const userId = await currentUserId(ctx);
    if (userId === null) return fail("unauthorized");
    const tripId = normalizeId(ctx, "trips", args.tripId);
    if (tripId === null || !(await isTripMember(ctx, tripId, userId))) return fail("not_found");

    const description = trimLine(args.description);
    const problem = expenseInputProblem(description, args);
    if (problem) return fail(problem);
    const people = normalizePeople(ctx, args);
    if (people === null || !(await allAreMembers(ctx, tripId, [...people.memberIds, people.payerId]))) {
      return fail("not_a_member");
    }
    if ((await consumeRateLimit(ctx, userId, "expense_write")) > 0) return fail("rate_limited");

    const expenseId = await ctx.db.insert("expenses", {
      tripId,
      payerId: people.payerId,
      description,
      amount: args.amount,
      split: args.split,
      createdBy: userId,
      updatedAt: Date.now(),
    });
    await writeShares(ctx, expenseId, tripId, people.payerId, args, people.memberIds);
    for (const personId of new Set([people.payerId, ...people.memberIds])) {
      await notify(ctx, { userId: personId, kind: "expense_added", actorId: userId, tripId });
    }
    return { status: "ok", expenseId };
  },
});

/**
 * `private.expense_change_problem`: the expense is live and on the caller's
 * trip; the caller paid, entered it, or organizes the trip; and everyone on
 * it is still a member.
 */
async function expenseChangeProblem(
  ctx: MutationCtx,
  rawExpenseId: string,
  userId: Id<"users">,
): Promise<{ expense: Doc<"expenses"> } | { status: string }> {
  const expenseId = normalizeId(ctx, "expenses", rawExpenseId);
  const expense = expenseId ? await ctx.db.get(expenseId) : null;
  if (
    expense === null ||
    expense.deletedAt !== undefined ||
    !(await isTripMember(ctx, expense.tripId, userId))
  ) {
    return { status: "not_found" };
  }
  const trip = await ctx.db.get(expense.tripId);
  if (
    userId !== expense.payerId &&
    userId !== expense.createdBy &&
    trip?.organizerId !== userId
  ) {
    return { status: "forbidden" };
  }
  const shares = await ctx.db
    .query("expenseShares")
    .withIndex("by_expense", (q) => q.eq("expenseId", expense._id))
    .take(1000);
  if (!(await allAreMembers(ctx, expense.tripId, [...shares.map((s) => s.memberId), expense.payerId]))) {
    return { status: "member_left" };
  }
  return { expense };
}

export const updateExpense = mutation({
  args: { expenseId: v.string(), ...expenseInput },
  returns: v.string(),
  handler: async (ctx, args) => {
    const userId = await currentUserId(ctx);
    if (userId === null) return "unauthorized";
    const found = await expenseChangeProblem(ctx, args.expenseId, userId);
    if ("status" in found) return found.status;
    const { expense } = found;

    const description = trimLine(args.description);
    const problem = expenseInputProblem(description, args);
    if (problem) return problem;
    const people = normalizePeople(ctx, args);
    if (
      people === null ||
      !(await allAreMembers(ctx, expense.tripId, [...people.memberIds, people.payerId]))
    ) {
      return "not_a_member";
    }
    if ((await consumeRateLimit(ctx, userId, "expense_write")) > 0) return "rate_limited";

    await ctx.db.patch(expense._id, {
      payerId: people.payerId,
      description,
      amount: args.amount,
      split: args.split,
      updatedBy: userId,
      updatedAt: Date.now(),
    });
    for (const share of await ctx.db
      .query("expenseShares")
      .withIndex("by_expense", (q) => q.eq("expenseId", expense._id))
      .take(1000)) {
      await ctx.db.delete(share._id);
    }
    await writeShares(ctx, expense._id, expense.tripId, people.payerId, args, people.memberIds);
    return "ok";
  },
});

/** Soft delete: the expense leaves every read and every balance. */
export const deleteExpense = mutation({
  args: { expenseId: v.string() },
  returns: v.string(),
  handler: async (ctx, args) => {
    const userId = await currentUserId(ctx);
    if (userId === null) return "unauthorized";
    const found = await expenseChangeProblem(ctx, args.expenseId, userId);
    if ("status" in found) return found.status;
    if ((await consumeRateLimit(ctx, userId, "expense_write")) > 0) return "rate_limited";
    await ctx.db.patch(found.expense._id, { deletedAt: Date.now(), deletedBy: userId });
    return "ok";
  },
});

/**
 * `trip_balances`: each member's net (and anyone who left owing or owed),
 * members first. Members only.
 */
export const balances = query({
  args: { tripId: v.string() },
  returns: v.array(v.object({ member_id: v.string(), net: v.number(), is_member: v.boolean() })),
  handler: async (ctx, args) => {
    const userId = await currentUserId(ctx);
    const tripId = normalizeId(ctx, "trips", args.tripId);
    if (tripId === null || !(await isTripMember(ctx, tripId, userId))) return [];
    const nets = await tripNets(ctx, tripId);
    const members = new Set<string>((await tripMemberRows(ctx, tripId)).map((m) => m.userId));
    const ids = new Set<string>([...members]);
    for (const [id, net] of nets) if (net !== 0) ids.add(id);
    return [...ids]
      .map((id) => ({
        member_id: id,
        net: nets.get(id as Id<"users">) ?? 0,
        is_member: members.has(id),
      }))
      .sort(
        (a, b) =>
          Number(b.is_member) - Number(a.is_member) ||
          (a.member_id < b.member_id ? -1 : a.member_id > b.member_id ? 1 : 0),
      );
  },
});

const settlementShape = v.object({
  id: v.string(),
  tripId: v.string(),
  fromId: v.string(),
  toId: v.string(),
  amount: v.number(),
  reversesId: v.union(v.string(), v.null()),
  createdBy: v.string(),
  createdAt: v.string(),
});

export const listSettlements = query({
  args: { tripId: v.string() },
  returns: v.array(settlementShape),
  handler: async (ctx, args) => {
    const userId = await currentUserId(ctx);
    const tripId = normalizeId(ctx, "trips", args.tripId);
    if (tripId === null || !(await isTripMember(ctx, tripId, userId))) return [];
    return (await tripSettlements(ctx, tripId)).map((s) => ({
      id: s._id as string,
      tripId: s.tripId as string,
      fromId: s.fromId as string,
      toId: s.toId as string,
      amount: s.amount,
      reversesId: (s.reversesId as string | undefined) ?? null,
      createdBy: s.createdBy as string,
      createdAt: iso(s._creationTime),
    }));
  },
});

/** Record that `from` paid `to`. Only one of the two may record it. */
export const recordSettlement = mutation({
  args: { tripId: v.string(), fromId: v.string(), toId: v.string(), amount: v.number() },
  returns: v.object({ status: v.string(), settlementId: v.union(v.string(), v.null()) }),
  handler: async (ctx, args) => {
    const fail = (status: string) => ({ status, settlementId: null });
    const userId = await currentUserId(ctx);
    if (userId === null) return fail("unauthorized");
    const tripId = normalizeId(ctx, "trips", args.tripId);
    if (tripId === null || !(await isTripMember(ctx, tripId, userId))) return fail("not_found");
    if (!isAmount(args.amount, 1)) return fail("invalid_amount");
    const fromId = normalizeId(ctx, "users", args.fromId);
    const toId = normalizeId(ctx, "users", args.toId);
    if (fromId === null || toId === null) return fail("not_a_member");
    if (fromId === toId) return fail("same_member");
    if (userId !== fromId && userId !== toId) return fail("forbidden");
    if (!(await allAreMembers(ctx, tripId, [fromId, toId]))) return fail("not_a_member");
    if ((await consumeRateLimit(ctx, userId, "settlement_write")) > 0) return fail("rate_limited");
    const settlementId = await ctx.db.insert("settlements", {
      tripId,
      fromId,
      toId,
      amount: args.amount,
      createdBy: userId,
    });
    await notify(ctx, {
      userId: userId === fromId ? toId : fromId,
      kind: "payment_recorded",
      actorId: userId,
      tripId,
    });
    return { status: "ok", settlementId };
  },
});

const REMIND_EVERY_MS = 24 * 3600 * 1000;

/**
 * Nudge someone who owes on this trip. Only a member who is owed can, once a
 * day per person. No amount leaves the money tab.
 */
export const remind = mutation({
  args: { tripId: v.string(), profileId: v.string() },
  returns: v.string(),
  handler: async (ctx, args) => {
    const userId = await currentUserId(ctx);
    if (userId === null) return "unauthorized";
    const tripId = normalizeId(ctx, "trips", args.tripId);
    if (tripId === null || !(await isTripMember(ctx, tripId, userId))) return "not_found";
    const debtorId = normalizeId(ctx, "users", args.profileId);
    if (debtorId === null || !(await isTripMember(ctx, tripId, debtorId))) return "not_a_member";
    const nets = await tripNets(ctx, tripId);
    if ((nets.get(userId) ?? 0) <= 0 || (nets.get(debtorId) ?? 0) >= 0) return "nothing_owed";
    const last = await ctx.db
      .query("notifications")
      .withIndex("by_user_fold", (q) =>
        q.eq("userId", debtorId).eq("foldKey", `payment_reminder|${tripId}|${userId}`),
      )
      .order("desc")
      .first();
    if (last !== null && last.updatedAt > Date.now() - REMIND_EVERY_MS) return "already_reminded";
    if ((await consumeRateLimit(ctx, userId, "settlement_write")) > 0) return "rate_limited";
    await notify(ctx, { userId: debtorId, kind: "payment_reminder", actorId: userId, tripId });
    return "ok";
  },
});

/**
 * Void a payment by recording its reverse. Settlements are append-only: a
 * void can't be voided (record the payment again), and a payment is voided
 * at most once.
 */
export const voidSettlement = mutation({
  args: { settlementId: v.string() },
  returns: v.string(),
  handler: async (ctx, args) => {
    const userId = await currentUserId(ctx);
    if (userId === null) return "unauthorized";
    const settlementId = normalizeId(ctx, "settlements", args.settlementId);
    const settlement = settlementId ? await ctx.db.get(settlementId) : null;
    if (
      settlement === null ||
      settlement.reversesId !== undefined ||
      !(await isTripMember(ctx, settlement.tripId, userId))
    ) {
      return "not_found";
    }
    if (userId !== settlement.fromId && userId !== settlement.toId) return "forbidden";
    const reversal = await ctx.db
      .query("settlements")
      .withIndex("by_reverses", (q) => q.eq("reversesId", settlement._id))
      .first();
    if (reversal !== null) return "already_voided";
    if (!(await allAreMembers(ctx, settlement.tripId, [settlement.fromId, settlement.toId]))) {
      return "member_left";
    }
    if ((await consumeRateLimit(ctx, userId, "settlement_write")) > 0) return "rate_limited";
    await ctx.db.insert("settlements", {
      tripId: settlement.tripId,
      fromId: settlement.toId,
      toId: settlement.fromId,
      amount: settlement.amount,
      reversesId: settlement._id,
      createdBy: userId,
    });
    return "ok";
  },
});
