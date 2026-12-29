import "server-only";

import { api } from "@/convex/_generated/api";
import { readQuery, runMutation } from "@/lib/convex/server";
import type { MapPlace } from "@/lib/place-types";
import { statusFailure, statusResult } from "@/lib/rpc-result";
import { isIsoDate, type TripDetails } from "@/lib/trip-fields";

/**
 * Server-only Trip helpers, backed by convex/trips.ts. Reads arrived with
 * tripplanner-s3a.3; writes with tripplanner-718.
 *
 * Each write function checks who is calling, validates, charges the
 * `trip_create` or `trip_write` rate limit in the same transaction, and
 * answers with a status that the helpers below turn into a result union.
 * Creating a trip adds the organizer as its first member; other members
 * join by accepting an invite (tripplanner-2o5.1).
 *
 * Read helpers throw `DataAccessError` when a call fails, so an outage
 * shows the error page instead of "no trips yet".
 *
 * Money-privacy note (ADR 0002): these expose trip metadata only. Money
 * reads (convex/money.ts) are members-only and never consult visibility.
 * `currency` names the unit a trip's amounts are kept in; it is not an
 * amount.
 */

export type TripVisibility = "private" | "unlisted" | "public";
export type TripMemberRole = "organizer" | "planner" | "member";

export type Trip = {
  id: string;
  organizer_id: string;
  name: string;
  description: string | null;
  start_date: string | null;
  end_date: string | null;
  visibility: TripVisibility;
  currency: string;
  destination: string | null;
  vibes: string[];
  stamp: string | null;
  cover_url: string | null;
  created_at: string;
  updated_at: string;
};
/** `place` is `null` until the organizer picks one, even when there is an older typed destination. */
export type TripWithPlace = Trip & { place: MapPlace | null };
export type TripMemberWithProfile = {
  profile_id: string;
  handle: string;
  display_name: string;
  avatar_url: string | null;
  role: TripMemberRole;
  joined_at: string;
};

export type TripWithMemberCount = Trip & { memberCount: number };

/**
 * A trip as a card. `faces`, `postCount` and `expenseCount` are for members;
 * an outsider's card has none of them.
 */
export type TripCard = TripWithMemberCount & {
  faces: { profile_id: string; display_name: string; avatar_url: string | null }[];
  postCount: number | null;
  expenseCount: number | null;
};

export type GetTripResult =
  | { ok: true; trip: Trip }
  | { ok: false; error: "not_found" | "unauthorized" | "unknown" };

type TripDetailsError =
  | "invalid_name"
  | "invalid_description"
  | "invalid_dates"
  | "invalid_place"
  | "place_required"
  | "invalid_vibes"
  | "invalid_stamp";

export type CreateTripResult =
  | { ok: true; tripId: string }
  | {
      ok: false;
      error:
        | TripDetailsError
        | "invalid_currency"
        | "rate_limited"
        | "unauthorized"
        | "unknown";
    };

export type UpdateTripResult =
  | { ok: true }
  | {
      ok: false;
      error:
        | TripDetailsError
        | "not_found"
        | "forbidden"
        | "rate_limited"
        | "unauthorized"
        | "unknown";
    };

export type DeleteTripResult =
  | { ok: true }
  | {
      ok: false;
      error:
        | "not_found"
        | "forbidden"
        | "unsettled_balance"
        | "rate_limited"
        | "unauthorized"
        | "unknown";
    };

export type LeaveTripResult =
  | { ok: true }
  | {
      ok: false;
      error:
        | "not_found"
        | "organizer_cannot_leave"
        | "unsettled_balance"
        | "rate_limited"
        | "unauthorized"
        | "unknown";
    };

export type RemoveTripMemberResult =
  | { ok: true }
  | {
      ok: false;
      error:
        | "not_found"
        | "forbidden"
        | "not_a_member"
        | "cannot_remove_organizer"
        | "unsettled_balance"
        | "rate_limited"
        | "unauthorized"
        | "unknown";
    };

const DEFAULT_LIMIT = 20;

/**
 * Trips the viewer is a member of, most recent first, with member counts.
 * Block checks don't apply: the viewer is already in every returned trip.
 */
export async function listTripsForViewer(
  _viewerId: string,
  opts?: { limit?: number },
): Promise<TripWithMemberCount[]> {
  return await readQuery(
    api.trips.listMine,
    { limit: opts?.limit ?? DEFAULT_LIMIT },
    "listTripsForViewer",
  );
}

/** The viewer's trips as cards, newest first. */
export async function listTripCards(): Promise<TripCard[]> {
  return await readQuery(api.trips.cards, {}, "listTripCards");
}

/** The trips on someone's profile that the viewer may see. */
export async function listProfileTrips(profileId: string): Promise<TripCard[]> {
  return await readQuery(api.trips.forProfile, { profileId }, "listProfileTrips");
}

/**
 * One trip: public and unlisted trips for anyone holding the id, private
 * trips for their members. `null` when it doesn't exist or isn't visible.
 */
export async function getTripById(tripId: string): Promise<TripWithPlace | null> {
  return await readQuery(api.trips.get, { tripId }, "getTripById");
}

/**
 * Members with handles and display names, organizer first. `[]` unless the
 * viewer is a member: even on a public trip the list is members-only. A
 * block between two members doesn't hide either name here (founder
 * decision, 2026-11-02).
 */
export async function getTripMembers(
  tripId: string,
): Promise<TripMemberWithProfile[]> {
  return await readQuery(api.trips.members, { tripId }, "getTripMembers");
}

/**
 * People who left a trip but still appear on its ledger, for the money
 * screens (Bead tripplanner-2o5.5). `[]` unless the viewer is a member.
 * Names only, no amounts.
 */
export async function getTripFormerMembers(
  tripId: string,
): Promise<{ profile_id: string; display_name: string }[]> {
  return await readQuery(api.trips.formerMembers, { tripId }, "getTripFormerMembers");
}

/** Whether `profileId` is in the trip (answered only to co-members). */
export async function isTripMember(
  tripId: string,
  profileId: string,
): Promise<boolean> {
  return await readQuery(api.trips.isMember, { tripId, profileId }, "isTripMember");
}

/**
 * Create a trip in `currency` with the caller as organizer. Private unless
 * they choose otherwise.
 */
export async function createTrip(
  details: TripDetails,
  currency: string,
): Promise<CreateTripResult> {
  if (!hasValidDates(details)) {
    return { ok: false, error: "invalid_dates" };
  }
  const result = await runMutation(
    api.trips.create,
    {
      name: details.name,
      currency,
      description: details.description,
      startDate: details.startDate,
      endDate: details.endDate,
      placeId: details.placeId,
      vibes: details.vibes,
      stamp: details.stamp,
      visibility: details.visibility,
    },
    "createTrip",
  );
  if (result?.status === "ok" && result.tripId) {
    return { ok: true, tripId: result.tripId };
  }
  return statusFailure("createTrip", result?.status ?? null, CREATE_TRIP_ERRORS);
}

/**
 * Replace a trip's editable details (organizer only). A `null` description
 * or date clears it. The currency never changes.
 */
export async function updateTrip(
  tripId: string,
  details: TripDetails,
): Promise<UpdateTripResult> {
  if (!hasValidDates(details)) {
    return { ok: false, error: "invalid_dates" };
  }
  const status = await runMutation(
    api.trips.update,
    {
      tripId,
      name: details.name,
      description: details.description,
      startDate: details.startDate,
      endDate: details.endDate,
      placeId: details.placeId,
      vibes: details.vibes,
      stamp: details.stamp,
      visibility: details.visibility,
    },
    "updateTrip",
  );
  return statusResult("updateTrip", status, UPDATE_TRIP_ERRORS);
}

/** Use one of the organizer's uploads as the trip's cover, or `null` for none. */
export async function setTripCover(tripId: string, imageId: string | null): Promise<boolean> {
  return (await runMutation(api.trips.setCover, { tripId, imageId }, "setTripCover")) === "ok";
}

/** Delete a trip and everything in it (organizer only). */
export async function deleteTrip(tripId: string): Promise<DeleteTripResult> {
  const status = await runMutation(api.trips.remove, { tripId }, "deleteTrip");
  return statusResult("deleteTrip", status, DELETE_TRIP_ERRORS);
}

/** Leave a trip. The organizer can't: they stay until the trip is deleted. */
export async function leaveTrip(tripId: string): Promise<LeaveTripResult> {
  const status = await runMutation(api.trips.leave, { tripId }, "leaveTrip");
  return statusResult("leaveTrip", status, LEAVE_TRIP_ERRORS);
}

/** Remove someone from a trip (organizer only; never the organizer). */
export async function removeTripMember(
  tripId: string,
  profileId: string,
): Promise<RemoveTripMemberResult> {
  const status = await runMutation(
    api.trips.removeMember,
    { tripId, profileId },
    "removeTripMember",
  );
  return statusResult("removeTripMember", status, REMOVE_TRIP_MEMBER_ERRORS);
}

type Failure<R> = R extends { ok: false; error: infer E } ? E : never;

const CREATE_TRIP_ERRORS: readonly Failure<CreateTripResult>[] = [
  "invalid_name",
  "invalid_description",
  "invalid_dates",
  "invalid_place",
  "place_required",
  "invalid_vibes",
  "invalid_stamp",
  "invalid_currency",
  "rate_limited",
  "unauthorized",
];
const UPDATE_TRIP_ERRORS: readonly Failure<UpdateTripResult>[] = [
  "invalid_name",
  "invalid_description",
  "invalid_dates",
  "invalid_place",
  "place_required",
  "invalid_vibes",
  "invalid_stamp",
  "not_found",
  "forbidden",
  "rate_limited",
  "unauthorized",
];
const DELETE_TRIP_ERRORS: readonly Failure<DeleteTripResult>[] = [
  "not_found",
  "forbidden",
  "unsettled_balance",
  "rate_limited",
  "unauthorized",
];
const LEAVE_TRIP_ERRORS: readonly Failure<LeaveTripResult>[] = [
  "not_found",
  "organizer_cannot_leave",
  "unsettled_balance",
  "rate_limited",
  "unauthorized",
];
const REMOVE_TRIP_MEMBER_ERRORS: readonly Failure<RemoveTripMemberResult>[] = [
  "not_found",
  "forbidden",
  "not_a_member",
  "cannot_remove_organizer",
  "unsettled_balance",
  "rate_limited",
  "unauthorized",
];

/** Browsers send valid yyyy-mm-dd dates; anything else never leaves the server. */
function hasValidDates(details: TripDetails): boolean {
  return [details.startDate, details.endDate].every(
    (date) => date === null || isIsoDate(date),
  );
}
