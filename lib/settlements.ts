import "server-only";

import { api } from "@/convex/_generated/api";
import { readQuery, runMutation } from "@/lib/convex/server";
import type { Balance } from "@/lib/money";
import { isRecordId } from "@/lib/record-id";
import { statusFailure, statusResult, type Failure } from "@/lib/rpc-result";

/**
 * Server-only settlement and balance helpers (Bead tripplanner-2o5.3).
 *
 * A settlement records that one member paid another outside the app. Backed
 * by convex/money.ts: settlements are append-only, nobody can change or
 * delete one. Each write function checks the caller, charges the
 * `settlement_write` rate limit in the same transaction, and answers with a
 * status that the write helpers below turn into a result union. Read helpers
 * throw `DataAccessError` when a call fails.
 *
 * Founder decisions (test plan section 12, Q3, 2026-11-08):
 *   - either party records or voids a settlement (`forbidden` for anyone else
 *     in the trip);
 *   - it counts toward balances at once, and nobody confirms it;
 *   - any amount is accepted, so partial payments and overpayments record as
 *     entered, and a typo gets voided.
 *
 * A void is a new row, not a change: the same amount paid back the other way,
 * with `reversesId` pointing at the settlement it reverses. Summing rows nets
 * it out, but a history should show it as "voided" on the original payment,
 * not as a payment of its own.
 *
 * Amounts are integer minor units of the trip's currency (`trips.currency`),
 * as in `lib/money.ts`. `getTripBalances` returns the `Balance` shape that
 * `simplifyDebts` takes, so suggested payments come straight from it.
 *
 * Money-privacy note (ADR 0002): settlements and balances reach the trip's
 * members only, whatever the trip's visibility; anyone else gets nothing.
 */

export type Settlement = {
  id: string;
  tripId: string;
  /** The member who paid. On a void, who was paid by the original. */
  fromId: string;
  /** The member who was paid. On a void, who paid in the original. */
  toId: string;
  amount: number;
  /** Set on a void: the settlement it reverses. */
  reversesId: string | null;
  /** Who recorded this row, which on a void is who voided it. */
  createdBy: string;
  createdAt: string;
};

/**
 * A member's net position on a trip: positive is owed money, negative owes.
 * `isMember` is false for someone who left with a balance, which only data
 * from before the balance rule can hold; they keep the rows summing to zero.
 */
export type TripBalance = Balance & { isMember: boolean };

export type SettlementInput = {
  fromId: string;
  toId: string;
  amount: number;
};

type SettlementInputError = "invalid_amount" | "same_member" | "not_a_member";

export type RecordSettlementResult =
  | { ok: true; settlementId: string }
  | {
      ok: false;
      error:
        | SettlementInputError
        | "not_found"
        | "forbidden"
        | "rate_limited"
        | "unauthorized"
        | "unknown";
    };

export type VoidSettlementResult =
  | { ok: true }
  | {
      ok: false;
      error:
        | "not_found"
        | "forbidden"
        | "already_voided"
        | "member_left"
        | "rate_limited"
        | "unauthorized"
        | "unknown";
    };

type SettlementRow = {
  id: string;
  trip_id: string;
  from_id: string;
  to_id: string;
  amount: number;
  reverses_id: string | null;
  created_by: string;
  created_at: string;
};

type TripBalanceRow = { member_id: string; net: number; is_member: boolean };

/**
 * Each member's net balance on a trip. Returns `[]` unless the viewer is a
 * member, even on a public trip. Every current member has a row, zero
 * included, and the rows sum to zero.
 */
export async function getTripBalances(tripId: string): Promise<TripBalance[]> {
  if (!isRecordId(tripId)) {
    return [];
  }
  const rows = await readQuery(api.money.balances, { tripId }, "getTripBalances");
  return rows.map(toTripBalance);
}

export async function listTripSettlements(
  tripId: string,
): Promise<Settlement[]> {
  if (!isRecordId(tripId)) {
    return [];
  }
  return await readQuery(api.money.listSettlements, { tripId }, "listTripSettlements");
}

export async function recordSettlement(
  tripId: string,
  input: SettlementInput,
): Promise<RecordSettlementResult> {
  if (!isRecordId(tripId)) {
    return { ok: false, error: "not_found" };
  }
  const problem = settlementInputError(input);
  if (problem) {
    return { ok: false, error: problem };
  }
  const result = await runMutation(
    api.money.recordSettlement,
    { tripId, fromId: input.fromId, toId: input.toId, amount: input.amount },
    "recordSettlement",
  );
  if (result?.status === "ok" && result.settlementId) {
    return { ok: true, settlementId: result.settlementId };
  }
  return statusFailure("recordSettlement", result?.status ?? null, RECORD_SETTLEMENT_ERRORS);
}

export async function voidSettlement(
  settlementId: string,
): Promise<VoidSettlementResult> {
  if (!isRecordId(settlementId)) {
    return { ok: false, error: "not_found" };
  }
  const status = await runMutation(api.money.voidSettlement, { settlementId }, "voidSettlement");
  return statusResult("voidSettlement", status, VOID_SETTLEMENT_ERRORS);
}

/**
 * Catches what can't reach the Convex function as typed, so it gets a typed
 * error rather than "unknown": amounts must be whole numbers of minor units,
 * and something that isn't a record id can't belong to a member. The
 * function checks everything else.
 */
export function settlementInputError(
  input: SettlementInput,
): SettlementInputError | null {
  if (!Number.isSafeInteger(input.amount)) {
    return "invalid_amount";
  }
  if (!isRecordId(input.fromId) || !isRecordId(input.toId)) {
    return "not_a_member";
  }
  if (input.fromId === input.toId) {
    return "same_member";
  }
  return null;
}

/** A `settlements` row as a `Settlement`. */
export function toSettlement(row: SettlementRow): Settlement {
  return {
    id: row.id,
    tripId: row.trip_id,
    fromId: row.from_id,
    toId: row.to_id,
    amount: row.amount,
    reversesId: row.reverses_id,
    createdBy: row.created_by,
    createdAt: row.created_at,
  };
}

/** A `trip_balances` row as a `TripBalance`, which `simplifyDebts` accepts. */
export function toTripBalance(row: TripBalanceRow): TripBalance {
  return { memberId: row.member_id, amount: row.net, isMember: row.is_member };
}

const RECORD_SETTLEMENT_ERRORS: readonly Failure<RecordSettlementResult>[] = [
  "invalid_amount",
  "same_member",
  "not_a_member",
  "not_found",
  "forbidden",
  "rate_limited",
  "unauthorized",
];
const VOID_SETTLEMENT_ERRORS: readonly Failure<VoidSettlementResult>[] = [
  "not_found",
  "forbidden",
  "already_voided",
  "member_left",
  "rate_limited",
  "unauthorized",
];

export type RemindResult =
  | { ok: true }
  | {
      ok: false;
      error:
        | "not_found"
        | "not_a_member"
        | "nothing_owed"
        | "already_reminded"
        | "rate_limited"
        | "unauthorized"
        | "unknown";
    };

/** Nudge someone who owes on the trip: an in-app alert, once a day each. */
export async function remindMember(tripId: string, profileId: string): Promise<RemindResult> {
  const status = await runMutation(api.money.remind, { tripId, profileId }, "remindMember");
  return statusResult("remindMember", status, REMIND_ERRORS);
}

const REMIND_ERRORS: readonly Failure<RemindResult>[] = [
  "not_found",
  "not_a_member",
  "nothing_owed",
  "already_reminded",
  "rate_limited",
  "unauthorized",
];
