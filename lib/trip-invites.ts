import "server-only";

import { api } from "@/convex/_generated/api";
import { readQuery, runMutation } from "@/lib/convex/server";
import { statusFailure, statusResult } from "@/lib/rpc-result";
import { getSiteUrl } from "@/lib/site-url";
import { isInviteToken, type InviteSettings } from "@/lib/trip-invite-fields";

/**
 * Server-only invite-link helpers (Bead tripplanner-2o5.1), backed by
 * convex/invites.ts. Each write checks who is calling, validates, charges
 * `trip_invite` or `trip_join` in the same transaction and answers with a
 * status, which these helpers turn into a result union. Only a trip's
 * organizer can read its links, so a token never reaches anyone else's page.
 *
 * A token is a bearer secret, like a password that lets someone into a trip:
 * it is never logged, and the only URL it appears in is the link itself.
 * `app/join/[token]/route.ts` moves it into a cookie after one hop (see
 * `rememberInvite` in `lib/auth-flow.ts`).
 */

export type TripInvite = {
  id: string;
  token: string;
  created_at: string;
  expires_at: string;
  max_uses: number;
  uses: number;
  revoked_at: string | null;
};

/**
 * What an invite page may show before someone joins. `tripId` is set only
 * when the viewer is already a member (the page then sends them to the trip).
 */
export type TripInvitePreview = {
  tripId: string | null;
  tripName: string;
  startDate: string | null;
  endDate: string | null;
  organizerDisplayName: string;
  memberCount: number;
};

type InviteWriteError = "not_found" | "forbidden" | "rate_limited" | "unauthorized";

export type CreateTripInviteResult =
  | { ok: true }
  | {
      ok: false;
      error: InviteWriteError | "invalid_expiry" | "invalid_max_uses" | "unknown";
    };

export type RevokeTripInviteResult =
  | { ok: true }
  | { ok: false; error: InviteWriteError | "unknown" };

export type AcceptTripInviteResult =
  | { ok: true; tripId: string }
  | {
      ok: false;
      error:
        | "invalid"
        | "expired"
        | "revoked"
        | "full"
        | "rate_limited"
        | "unauthorized"
        | "unknown";
    };

/** The shareable link for a token. */
export function inviteUrl(token: string): string {
  return `${getSiteUrl()}/join/${token}`;
}

/** The trip's most recent link (live or not), for its organizer only. */
export async function getNewestTripInvite(tripId: string): Promise<TripInvite | null> {
  return await readQuery(api.invites.newest, { tripId }, "getNewestTripInvite");
}

/**
 * Whether links the caller makes can bring in new accounts: only when the
 * caller's own address is allow-listed (no invite chaining).
 */
export async function canInviteNewAccounts(): Promise<boolean> {
  return await readQuery(api.invites.canInviteNewAccounts, {}, "canInviteNewAccounts");
}

/**
 * The preview for a token: trip name, dates, organizer and member count. `null`
 * for a malformed, unknown, revoked, expired or full link, and for someone
 * blocked with anyone on the trip.
 */
export async function getTripInvitePreview(token: string): Promise<TripInvitePreview | null> {
  if (!isInviteToken(token)) {
    return null;
  }
  const data = await readQuery(api.invites.preview, { token }, "getTripInvitePreview");
  if (!data) {
    return null;
  }
  return {
    tripId: data.trip_id,
    tripName: data.trip_name,
    startDate: data.start_date,
    endDate: data.end_date,
    organizerDisplayName: data.organizer_display_name,
    memberCount: data.member_count,
  };
}

/** Make a new link for a trip, revoking its current one (organizer only). */
export async function createTripInvite(
  tripId: string,
  settings: InviteSettings,
): Promise<CreateTripInviteResult> {
  if (!Number.isInteger(settings.expiresInDays)) {
    return { ok: false, error: "invalid_expiry" };
  }
  if (!Number.isInteger(settings.maxUses)) {
    return { ok: false, error: "invalid_max_uses" };
  }
  const result = await runMutation(
    api.invites.create,
    { tripId, expiresInDays: settings.expiresInDays, maxUses: settings.maxUses },
    "createTripInvite",
  );
  return statusResult("createTripInvite", result?.status ?? null, CREATE_TRIP_INVITE_ERRORS);
}

export async function revokeTripInvite(inviteId: string): Promise<RevokeTripInviteResult> {
  const status = await runMutation(api.invites.revoke, { inviteId }, "revokeTripInvite");
  return statusResult("revokeTripInvite", status, REVOKE_TRIP_INVITE_ERRORS);
}

/**
 * Join the trip behind a link. Someone already in the trip gets `ok` too,
 * with the trip id, so following an old link just opens the trip.
 */
export async function acceptTripInvite(token: string): Promise<AcceptTripInviteResult> {
  if (!isInviteToken(token)) {
    return { ok: false, error: "invalid" };
  }
  const result = await runMutation(api.invites.accept, { token }, "acceptTripInvite");
  if ((result?.status === "ok" || result?.status === "already_member") && result.tripId) {
    return { ok: true, tripId: result.tripId };
  }
  return statusFailure("acceptTripInvite", result?.status ?? null, ACCEPT_TRIP_INVITE_ERRORS);
}

type Failure<R> = R extends { ok: false; error: infer E } ? E : never;

const CREATE_TRIP_INVITE_ERRORS: readonly Failure<CreateTripInviteResult>[] = [
  "not_found",
  "forbidden",
  "invalid_expiry",
  "invalid_max_uses",
  "rate_limited",
  "unauthorized",
];
const REVOKE_TRIP_INVITE_ERRORS: readonly Failure<RevokeTripInviteResult>[] = [
  "not_found",
  "forbidden",
  "rate_limited",
  "unauthorized",
];
const ACCEPT_TRIP_INVITE_ERRORS: readonly Failure<AcceptTripInviteResult>[] = [
  "invalid",
  "expired",
  "revoked",
  "full",
  "rate_limited",
  "unauthorized",
];
