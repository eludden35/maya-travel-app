import "server-only";

import { api } from "@/convex/_generated/api";
import { readQuery, runMutation } from "@/lib/convex/server";
import { statusResult, type Failure } from "@/lib/rpc-result";

/** A trip's itinerary (convex/moments.ts): members only, kept by all of them. */
export type Moment = {
  id: string;
  title: string;
  /** "yyyy-mm-dd" and "hh:mm", local to the trip. */
  date: string | null;
  time: string | null;
  place: string | null;
  note: string | null;
};

export type MomentDetails = Omit<Moment, "id">;

export type SaveMomentResult =
  | { ok: true }
  | {
      ok: false;
      error:
        | "invalid_title"
        | "invalid_place"
        | "invalid_note"
        | "invalid_date"
        | "invalid_time"
        | "too_many"
        | "moment_not_found"
        | "not_found"
        | "rate_limited"
        | "unauthorized"
        | "unknown";
    };

const SAVE_MOMENT_ERRORS: readonly Failure<SaveMomentResult>[] = [
  "invalid_title",
  "invalid_place",
  "invalid_note",
  "invalid_date",
  "invalid_time",
  "too_many",
  "moment_not_found",
  "not_found",
  "rate_limited",
  "unauthorized",
];

/** By day and time, undated last. Empty unless the viewer is a member. */
export async function listMoments(tripId: string): Promise<Moment[]> {
  return await readQuery(api.moments.list, { tripId }, "listMoments");
}

/** Add a moment, or change `momentId`. */
export async function saveMoment(
  tripId: string,
  momentId: string | null,
  details: MomentDetails,
): Promise<SaveMomentResult> {
  const status = await runMutation(api.moments.save, { tripId, momentId, ...details }, "saveMoment");
  return statusResult("saveMoment", status, SAVE_MOMENT_ERRORS);
}

export async function removeMoment(tripId: string, momentId: string): Promise<SaveMomentResult> {
  const status = await runMutation(api.moments.remove, { tripId, momentId }, "removeMoment");
  return statusResult("removeMoment", status, SAVE_MOMENT_ERRORS);
}
