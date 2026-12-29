"use server";

import { revalidatePath } from "next/cache";

import type { ConfirmState } from "@/app/_actions/trips-actions";
import { removeMoment, saveMoment } from "@/lib/moments";
import { isRecordId } from "@/lib/record-id";

export type MomentFormState = {
  error: { field: "title" | "when" | "place" | "note" | null; message: string } | null;
  /** Counts saves, so the dialog knows to close. */
  saved: number;
};

/** Adds a moment to the itinerary, or changes `momentId`. */
export async function saveMomentAction(
  tripId: string,
  momentId: string | null,
  previous: MomentFormState,
  formData: FormData,
): Promise<MomentFormState> {
  const text = (field: string) => {
    const value = formData.get(field);
    return typeof value === "string" ? value.trim() : "";
  };
  const fail = (field: NonNullable<MomentFormState["error"]>["field"], message: string) => ({
    ...previous,
    error: { field, message },
  });
  if (!isRecordId(tripId) || (momentId !== null && !isRecordId(momentId))) {
    return fail(null, COPY.not_found);
  }
  const result = await saveMoment(tripId, momentId, {
    title: text("title"),
    date: text("date") || null,
    time: text("time") || null,
    place: text("place") || null,
    note: text("note") || null,
  });
  if (!result.ok) {
    switch (result.error) {
      case "invalid_title":
        return fail("title", "Give it a name: one line, up to 80 characters.");
      case "invalid_date":
        return fail("when", "Check the date.");
      case "invalid_time":
        return fail("when", "Pick a day to go with the time.");
      case "invalid_place":
        return fail("place", "Keep the place to one line, up to 80 characters.");
      case "invalid_note":
        return fail("note", "Keep the note under 500 characters.");
      default:
        return fail(null, COPY[result.error]);
    }
  }
  revalidatePath(`/trips/${tripId}`);
  return { error: null, saved: previous.saved + 1 };
}

export async function removeMomentAction(tripId: string, momentId: string): Promise<ConfirmState> {
  if (!isRecordId(tripId) || !isRecordId(momentId)) return { error: COPY.not_found };
  const result = await removeMoment(tripId, momentId);
  if (!result.ok && result.error !== "moment_not_found") {
    return { error: result.error in COPY ? COPY[result.error as keyof typeof COPY] : COPY.unknown };
  }
  revalidatePath(`/trips/${tripId}`);
  return { error: null };
}

const COPY = {
  not_found: "This trip isn't available anymore.",
  moment_not_found: "Someone already removed this one.",
  too_many: "That's a full itinerary. Remove something first.",
  rate_limited: "That's a lot of trip changes for one hour. Try again in a little while.",
  unauthorized: "Your session ended. Sign in again to keep going.",
  unknown: "Something went wrong. Please try again.",
} as const;
