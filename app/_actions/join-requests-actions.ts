"use server";

import { revalidatePath } from "next/cache";

import type { ConfirmState } from "@/app/_actions/trips-actions";
import { askToJoin, decideJoinRequest, withdrawJoinRequest } from "@/lib/join-requests";
import { isRecordId } from "@/lib/record-id";

export type JoinFormState = { error: string | null };

export async function askToJoinAction(
  tripId: string,
  _previous: JoinFormState,
  formData: FormData,
): Promise<JoinFormState> {
  if (!isRecordId(tripId)) return { error: COPY.not_found };
  const note = formData.get("note");
  const result = await askToJoin(tripId, typeof note === "string" && note.trim() ? note : null);
  // Asked already: the page shows that once it refreshes.
  if (!result.ok && result.error !== "already_asked" && result.error !== "already_member") {
    return { error: COPY[result.error] };
  }
  revalidatePath(`/trips/${tripId}`);
  return { error: null };
}

export async function withdrawJoinRequestAction(tripId: string): Promise<JoinFormState> {
  if (!isRecordId(tripId)) return { error: COPY.not_found };
  const result = await withdrawJoinRequest(tripId);
  if (!result.ok) return { error: COPY[result.error] };
  revalidatePath(`/trips/${tripId}`);
  return { error: null };
}

export async function decideJoinRequestAction(
  tripId: string,
  requestId: string,
  accept: boolean,
): Promise<ConfirmState> {
  if (!isRecordId(tripId) || !isRecordId(requestId)) return { error: COPY.gone };
  const result = await decideJoinRequest(requestId, accept);
  if (!result.ok && result.error !== "already_decided") {
    return { error: result.error === "not_found" ? COPY.gone : COPY[result.error] };
  }
  revalidatePath("/", "layout");
  return { error: null };
}

const COPY = {
  gone: "This request isn't open anymore.",
  not_found: "This trip isn't taking requests anymore.",
  already_member: "You're already on this trip.",
  already_asked: "You've already asked.",
  already_decided: "This request was already answered.",
  declined: "The organizer said no this time. You can ask again in a week.",
  invalid_note: "Keep the note under 300 characters.",
  rate_limited: "That's a lot of requests for one day. Try again tomorrow.",
  unauthorized: "Your session ended. Sign in again to keep going.",
  unknown: "Something went wrong. Please try again.",
} as const;
