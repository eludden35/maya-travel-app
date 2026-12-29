import type { Doc, Id, TableNames } from "../_generated/dataModel";
import { env, type MutationCtx, type QueryCtx } from "../_generated/server";

import { notify } from "./notify";

type Ctx = QueryCtx | MutationCtx;

/**
 * Turn a client-supplied id string into an id of `table`, or `null`. Every
 * public function takes ids as plain strings and normalizes them here, so a
 * malformed or foreign id reads as "not found" (as a bad uuid did before)
 * instead of failing argument validation.
 */
export function normalizeId<T extends TableNames>(
  ctx: Ctx,
  table: T,
  id: string | null | undefined,
): Id<T> | null {
  return id ? ctx.db.normalizeId(table, id) : null;
}

export async function membership(
  ctx: Ctx,
  tripId: Id<"trips">,
  userId: Id<"users"> | null,
): Promise<Doc<"tripMembers"> | null> {
  if (userId === null) return null;
  return await ctx.db
    .query("tripMembers")
    .withIndex("by_trip_user", (q) => q.eq("tripId", tripId).eq("userId", userId))
    .unique();
}

/** `private.is_trip_member`. */
export async function isTripMember(
  ctx: Ctx,
  tripId: Id<"trips">,
  userId: Id<"users"> | null,
): Promise<boolean> {
  return (await membership(ctx, tripId, userId)) !== null;
}

export async function tripMemberRows(
  ctx: Ctx,
  tripId: Id<"trips">,
): Promise<Doc<"tripMembers">[]> {
  // A trip is a group of people who travel together: small by nature.
  return await ctx.db
    .query("tripMembers")
    .withIndex("by_trip_user", (q) => q.eq("tripId", tripId))
    .take(1000);
}

/** `private.blocked_either_way`, between two people. */
export async function blockedEitherWay(
  ctx: Ctx,
  a: Id<"users">,
  b: Id<"users">,
): Promise<boolean> {
  const [ab, ba] = await Promise.all([
    ctx.db
      .query("blocks")
      .withIndex("by_blocker_blocked", (q) => q.eq("blockerId", a).eq("blockedId", b))
      .unique(),
    ctx.db
      .query("blocks")
      .withIndex("by_blocker_blocked", (q) => q.eq("blockerId", b).eq("blockedId", a))
      .unique(),
  ]);
  return ab !== null || ba !== null;
}

/** `private.blocked_with_trip`: a block, either way, with anyone on the trip. */
export async function blockedWithTrip(
  ctx: Ctx,
  tripId: Id<"trips">,
  userId: Id<"users"> | null,
): Promise<boolean> {
  if (userId === null) return false;
  for (const member of await tripMemberRows(ctx, tripId)) {
    if (await blockedEitherWay(ctx, member.userId, userId)) {
      return true;
    }
  }
  return false;
}

/** Live (not deleted) expenses of a trip, newest first. */
export async function liveExpenses(
  ctx: Ctx,
  tripId: Id<"trips">,
): Promise<Doc<"expenses">[]> {
  const rows = await ctx.db
    .query("expenses")
    .withIndex("by_trip", (q) => q.eq("tripId", tripId))
    .order("desc")
    .take(5000);
  return rows.filter((row) => row.deletedAt === undefined);
}

/**
 * `private.trip_nets`: each person's net position on the trip's ledger.
 * Positive means the trip owes them. Includes people who have left.
 */
export async function tripNets(
  ctx: Ctx,
  tripId: Id<"trips">,
): Promise<Map<Id<"users">, number>> {
  const nets = new Map<Id<"users">, number>();
  const add = (userId: Id<"users">, amount: number) =>
    nets.set(userId, (nets.get(userId) ?? 0) + amount);

  const expenses = await liveExpenses(ctx, tripId);
  const live = new Set(expenses.map((e) => e._id));
  for (const expense of expenses) {
    add(expense.payerId, expense.amount);
  }
  const shares = await ctx.db
    .query("expenseShares")
    .withIndex("by_trip", (q) => q.eq("tripId", tripId))
    .take(Math.max(1000, 12000 - expenses.length));
  for (const share of shares) {
    if (live.has(share.expenseId)) {
      add(share.memberId, -share.amount);
    }
  }
  for (const settlement of await tripSettlements(ctx, tripId)) {
    add(settlement.fromId, settlement.amount);
    add(settlement.toId, -settlement.amount);
  }
  return nets;
}

export async function tripSettlements(
  ctx: Ctx,
  tripId: Id<"trips">,
): Promise<Doc<"settlements">[]> {
  return await ctx.db
    .query("settlements")
    .withIndex("by_trip", (q) => q.eq("tripId", tripId))
    .order("desc")
    .take(2000);
}

/** `private.trip_departure_blocker`: someone with a nonzero balance can't leave. */
export async function departureBlocker(
  ctx: Ctx,
  tripId: Id<"trips">,
  userId: Id<"users">,
  nets?: Map<Id<"users">, number>,
): Promise<"unsettled_balance" | null> {
  const balances = nets ?? (await tripNets(ctx, tripId));
  return (balances.get(userId) ?? 0) !== 0 ? "unsettled_balance" : null;
}

/** `private.lock_trip_members`: every id given is a current member. */
export async function allAreMembers(
  ctx: Ctx,
  tripId: Id<"trips">,
  userIds: readonly (Id<"users"> | null)[],
): Promise<boolean> {
  if (userIds.some((id) => id === null)) return false;
  for (const userId of new Set(userIds)) {
    if (!(await isTripMember(ctx, tripId, userId))) {
      return false;
    }
  }
  return true;
}

/** `private.trip_invite_problem`. */
export function inviteProblem(
  invite: Doc<"tripInvites"> | null,
): "invalid" | "revoked" | "expired" | "full" | null {
  if (invite === null) return "invalid";
  if (invite.revokedAt !== undefined) return "revoked";
  if (invite.expiresAt <= Date.now()) return "expired";
  if (invite.uses >= invite.maxUses) return "full";
  return null;
}

export const INVITE_TOKEN_SHAPE = /^[A-Za-z0-9_-]{22}$/;

export async function inviteByToken(
  ctx: Ctx,
  token: string | null | undefined,
): Promise<Doc<"tripInvites"> | null> {
  if (!token || !INVITE_TOKEN_SHAPE.test(token)) return null;
  return await ctx.db
    .query("tripInvites")
    .withIndex("by_token", (q) => q.eq("token", token))
    .unique();
}

/** `private.join_trip_by_invite`: add a member and count the use. */
export async function joinTripByInvite(
  ctx: MutationCtx,
  invite: Doc<"tripInvites">,
  userId: Id<"users">,
): Promise<boolean> {
  if (await isTripMember(ctx, invite.tripId, userId)) {
    return false;
  }
  await ctx.db.insert("tripMembers", {
    tripId: invite.tripId,
    userId,
    role: "member",
    joinedAt: Date.now(),
  });
  await ctx.db.patch(invite._id, { uses: invite.uses + 1 });
  const trip = await ctx.db.get(invite.tripId);
  if (trip) {
    await notify(ctx, { userId: trip.organizerId, kind: "trip_join", actorId: userId, tripId: trip._id });
  }
  return true;
}

/** Entries from the ONBOARDING_ALLOWLIST env var (comma separated). */
export function envAllowlist(raw: string | undefined = env.ONBOARDING_ALLOWLIST): Set<string> {
  return new Set(
    (raw ?? "")
      .split(",")
      .map((entry) => entry.trim().toLowerCase())
      .filter((entry) => entry.length > 0),
  );
}

/** `private.email_is_allowlisted`, plus the ONBOARDING_ALLOWLIST env var. */
export async function emailIsAllowlisted(ctx: Ctx, email: string | undefined): Promise<boolean> {
  const address = (email ?? "").trim().toLowerCase();
  const domain = address.includes("@") ? `@${address.split("@")[1]}` : null;
  const fromEnv = envAllowlist();
  if (address && (fromEnv.has(address) || (domain !== null && fromEnv.has(domain)))) return true;
  for (const entry of ["*", address, domain]) {
    if (!entry) continue;
    const hit = await ctx.db
      .query("onboardingAllowlist")
      .withIndex("by_entry", (q) => q.eq("entry", entry))
      .first();
    if (hit !== null) return true;
  }
  return false;
}

/** `private.account_is_allowlisted`. */
export async function accountIsAllowlisted(
  ctx: Ctx,
  userId: Id<"users"> | null,
): Promise<boolean> {
  if (userId === null) return false;
  const user = await ctx.db.get(userId);
  return user !== null && (await emailIsAllowlisted(ctx, user.email));
}

export function iso(ms: number): string {
  return new Date(ms).toISOString();
}
