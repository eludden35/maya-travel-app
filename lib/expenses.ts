import "server-only";

import { api } from "@/convex/_generated/api";
import { readQuery, runMutation } from "@/lib/convex/server";
import type { Share } from "@/lib/money";
import { isRecordId } from "@/lib/record-id";
import { statusFailure, statusResult, type Failure } from "@/lib/rpc-result";

/**
 * Server-only expense helpers (Bead tripplanner-2o5.2).
 *
 * Backed by convex/money.ts. Each write function checks the caller and the
 * whole expense, charges the `expense_write` rate limit in the same
 * transaction, and answers with a status that the write helpers below turn
 * into a result union. Read helpers throw `DataAccessError` when a call
 * fails.
 *
 * Amounts are integer minor units of the trip's currency (`trips.currency`),
 * as in `lib/money.ts`: read what people type with `parseMoney` and show it
 * with `formatMoney`. For an equal split the server computes the shares by
 * the rule `splitEqual` implements, so a form can preview them with
 * `splitEqual` and show the same cents.
 *
 * Founder decisions (test plan section 12, 2026-11-03):
 *   - the payer, the member who added an expense, or the organizer may edit
 *     or delete it (`forbidden` for anyone else in the trip);
 *   - a delete is soft: the expense disappears for every member, and the row
 *     is kept for the founder;
 *   - once someone on an expense has left the trip, it can't be edited or
 *     deleted (`member_left`), so a settled balance never moves.
 *
 * Money-privacy note (ADR 0002): the functions return these to the trip's
 * members only, whatever the trip's visibility; anyone else reads nothing.
 */

export type ExpenseSplit = "equal" | "exact";

export type Expense = {
  id: string;
  tripId: string;
  payerId: string;
  description: string;
  amount: number;
  split: ExpenseSplit;
  /** Everyone in the split, by member id; a share can be zero. */
  shares: Share[];
  /** Null once the member who added it has deleted their account. */
  createdBy: string | null;
  createdAt: string;
  /** Null until the first edit. */
  updatedBy: string | null;
  updatedAt: string;
};

/**
 * An expense as entered. An equal split names who's in it and the server
 * computes the shares; an exact split gives each member's share.
 */
export type ExpenseInput = {
  payerId: string;
  description: string;
  amount: number;
} & (
  | { split: "equal"; memberIds: readonly string[] }
  | { split: "exact"; shares: readonly Share[] }
);

type ExpenseInputError =
  | "invalid_description"
  | "invalid_amount"
  | "invalid_shares"
  | "not_a_member"
  | "shares_mismatch";

export type CreateExpenseResult =
  | { ok: true; expenseId: string }
  | {
      ok: false;
      error:
        | ExpenseInputError
        | "not_found"
        | "rate_limited"
        | "unauthorized"
        | "unknown";
    };

export type UpdateExpenseResult =
  | { ok: true }
  | {
      ok: false;
      error:
        | ExpenseInputError
        | "not_found"
        | "forbidden"
        | "member_left"
        | "rate_limited"
        | "unauthorized"
        | "unknown";
    };

export type DeleteExpenseResult =
  | { ok: true }
  | {
      ok: false;
      error:
        | "not_found"
        | "forbidden"
        | "member_left"
        | "rate_limited"
        | "unauthorized"
        | "unknown";
    };

type ExpenseRow = {
  id: string;
  trip_id: string;
  payer_id: string;
  description: string;
  amount: number;
  split: ExpenseSplit;
  created_by: string | null;
  created_at: string;
  updated_by: string | null;
  updated_at: string;
  expense_shares: { member_id: string; amount: number }[];
};

/**
 * A trip's expenses with their shares, newest first. Returns `[]` unless the
 * viewer is a member, even on a public trip. Deleted expenses never appear.
 */
export async function listTripExpenses(tripId: string): Promise<Expense[]> {
  if (!isRecordId(tripId)) {
    return [];
  }
  return await readQuery(api.money.listExpenses, { tripId }, "listTripExpenses");
}

export async function getExpense(expenseId: string): Promise<Expense | null> {
  if (!isRecordId(expenseId)) {
    return null;
  }
  return await readQuery(api.money.getExpense, { expenseId }, "getExpense");
}

export async function createExpense(
  tripId: string,
  input: ExpenseInput,
): Promise<CreateExpenseResult> {
  if (!isRecordId(tripId)) {
    return { ok: false, error: "not_found" };
  }
  const problem = expenseInputError(input);
  if (problem) {
    return { ok: false, error: problem };
  }
  const result = await runMutation(
    api.money.createExpense,
    { tripId, ...toArgs(input) },
    "createExpense",
  );
  if (result?.status === "ok" && result.expenseId) {
    return { ok: true, expenseId: result.expenseId };
  }
  return statusFailure("createExpense", result?.status ?? null, CREATE_EXPENSE_ERRORS);
}

export async function updateExpense(
  expenseId: string,
  input: ExpenseInput,
): Promise<UpdateExpenseResult> {
  if (!isRecordId(expenseId)) {
    return { ok: false, error: "not_found" };
  }
  const problem = expenseInputError(input);
  if (problem) {
    return { ok: false, error: problem };
  }
  const status = await runMutation(
    api.money.updateExpense,
    { expenseId, ...toArgs(input) },
    "updateExpense",
  );
  return statusResult("updateExpense", status, UPDATE_EXPENSE_ERRORS);
}

export async function deleteExpense(
  expenseId: string,
): Promise<DeleteExpenseResult> {
  if (!isRecordId(expenseId)) {
    return { ok: false, error: "not_found" };
  }
  const status = await runMutation(api.money.deleteExpense, { expenseId }, "deleteExpense");
  return statusResult("deleteExpense", status, DELETE_EXPENSE_ERRORS);
}

/**
 * Catches what can't reach the Convex function as typed, so it gets a typed
 * error rather than "unknown": amounts must be whole numbers of minor units,
 * and something that isn't a record id can't belong to a member. The
 * function checks everything else
 * (ranges, duplicates, the description, whether an exact split adds up).
 */
export function expenseInputError(
  input: ExpenseInput,
): "invalid_amount" | "invalid_shares" | "not_a_member" | null {
  if (!Number.isSafeInteger(input.amount)) {
    return "invalid_amount";
  }
  if (input.split !== "equal" && input.split !== "exact") {
    return "invalid_shares";
  }
  if (
    input.split === "exact" &&
    !input.shares.every((share) => Number.isSafeInteger(share.amount))
  ) {
    return "invalid_shares";
  }
  const memberIds =
    input.split === "exact"
      ? input.shares.map((share) => share.memberId)
      : input.memberIds;
  if (![input.payerId, ...memberIds].every(isRecordId)) {
    return "not_a_member";
  }
  return null;
}

/** An `expenses` row with its embedded shares, as an `Expense`. */
export function toExpense(row: ExpenseRow): Expense {
  return {
    id: row.id,
    tripId: row.trip_id,
    payerId: row.payer_id,
    description: row.description,
    amount: row.amount,
    split: row.split,
    // By member id, so the same expense always reads the same.
    shares: row.expense_shares
      .map((share) => ({ memberId: share.member_id, amount: share.amount }))
      .sort((a, b) =>
        a.memberId < b.memberId ? -1 : a.memberId > b.memberId ? 1 : 0,
      ),
    createdBy: row.created_by,
    createdAt: row.created_at,
    updatedBy: row.updated_by,
    updatedAt: row.updated_at,
  };
}

function toArgs(input: ExpenseInput) {
  return {
    payerId: input.payerId,
    description: input.description,
    amount: input.amount,
    split: input.split,
    memberIds:
      input.split === "exact"
        ? input.shares.map((share) => share.memberId)
        : [...input.memberIds],
    amounts:
      input.split === "exact" ? input.shares.map((share) => share.amount) : null,
  };
}

const INPUT_ERRORS: readonly ExpenseInputError[] = [
  "invalid_description",
  "invalid_amount",
  "invalid_shares",
  "not_a_member",
  "shares_mismatch",
];
const CREATE_EXPENSE_ERRORS: readonly Failure<CreateExpenseResult>[] = [
  ...INPUT_ERRORS,
  "not_found",
  "rate_limited",
  "unauthorized",
];
const UPDATE_EXPENSE_ERRORS: readonly Failure<UpdateExpenseResult>[] = [
  ...INPUT_ERRORS,
  "not_found",
  "forbidden",
  "member_left",
  "rate_limited",
  "unauthorized",
];
const DELETE_EXPENSE_ERRORS: readonly Failure<DeleteExpenseResult>[] = [
  "not_found",
  "forbidden",
  "member_left",
  "rate_limited",
  "unauthorized",
];
