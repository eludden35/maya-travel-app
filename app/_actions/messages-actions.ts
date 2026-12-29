"use server";

import { revalidatePath } from "next/cache";

import type { ConfirmState } from "@/app/_actions/trips-actions";
import { removeMessage, sendMessage } from "@/lib/messages";
import { isRecordId } from "@/lib/record-id";

/** `null` when it was sent, else what to tell the writer. */
export async function sendMessageAction(
  handle: string,
  body: string,
  tripId: string | null,
): Promise<string | null> {
  if (tripId !== null && !isRecordId(tripId)) return COPY.invalid_trip;
  const result = await sendMessage(handle, body, tripId);
  return result.ok ? null : COPY[result.error];
}

export async function removeMessageAction(handle: string, messageId: string): Promise<ConfirmState> {
  if (!isRecordId(messageId) || !(await removeMessage(messageId))) return { error: COPY.unknown };
  revalidatePath(`/messages/${handle}`);
  return { error: null };
}

const COPY = {
  not_found: "This person isn't available anymore.",
  unavailable: "You can't message this person.",
  invalid_body: "Write something first: up to 2,000 characters.",
  invalid_trip: "You're not both on that trip anymore. Pick another, or none.",
  rate_limited: "That's a lot of messages in an hour. Take a break and try again later.",
  unauthorized: "Your session ended. Sign in again to keep going.",
  unknown: "Something went wrong. Please try again.",
} as const;
