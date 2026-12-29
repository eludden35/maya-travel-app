"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import type { ConfirmState } from "@/app/_actions/trips-actions";
import { readPostBody, readPostcard } from "@/lib/post-fields";
import {
  createTripPost,
  deleteTripPost,
} from "@/lib/posts";
import { isRecordId } from "@/lib/record-id";

/**
 * Server Action wrappers for posts (Bead tripplanner-2o5.6): notes on a trip,
 * and postcards with photos.
 *
 * Same shape as `app/_actions/trips-actions.ts`: ids from the client are
 * checked with `isRecordId` before anything reaches the database, and every
 * message is written here, so no database text reaches the browser. The RPCs
 * charge their rate limits in the same transaction as the write, so these
 * wrappers don't call `withRateLimit`.
 *
 * The UI calls a post without photos a "note" and one with them a "postcard".
 */

export type NoteFormState = {
  error: string | null;
  /** Counts successful posts, so the composer knows to clear itself. */
  posted: number;
};

export type PostcardFormState = { error: string | null };

export async function createTripPostAction(
  tripId: string,
  previous: NoteFormState,
  formData: FormData,
): Promise<NoteFormState> {
  if (!isRecordId(tripId)) {
    return { ...previous, error: NOTE_COPY.not_found };
  }
  const result = await createTripPost(tripId, readPostBody(formData));
  if (!result.ok) {
    // A note has no photos, moment or audience to be wrong.
    const copy: Partial<Record<typeof result.error, string>> = NOTE_COPY;
    return { ...previous, error: copy[result.error] ?? NOTE_COPY.unknown };
  }
  revalidatePath(`/trips/${tripId}`);
  return { error: null, posted: previous.posted + 1 };
}

export async function deletePostAction(
  postId: string,
  leaveTo: "/" | null,
): Promise<ConfirmState> {
  if (!isRecordId(postId)) {
    return { error: DELETE_COPY.not_found };
  }
  const result = await deleteTripPost(postId);
  // A note that's already gone is gone either way.
  if (!result.ok && result.error !== "not_found") {
    return { error: DELETE_COPY[result.error] };
  }
  revalidatePath("/", "layout");
  // A post's own page is gone with it.
  if (leaveTo !== null) redirect(leaveTo);
  return { error: null };
}

/**
 * Sends a postcard. The photos are already uploaded; `photos` is a JSON list
 * of their ids and descriptions, which Convex checks belong to the caller.
 */
export async function sendPostcardAction(
  tripId: string,
  _previous: PostcardFormState,
  formData: FormData,
): Promise<PostcardFormState> {
  if (!isRecordId(tripId)) return { error: POSTCARD_COPY.not_found };
  const postcard = readPostcard(formData);
  if (postcard === null) return { error: POSTCARD_COPY.unknown };
  if (postcard.photos.length === 0) return { error: POSTCARD_COPY.no_photo };
  const result = await createTripPost(tripId, readPostBody(formData), postcard);
  if (!result.ok) return { error: POSTCARD_COPY[result.error] };
  revalidatePath("/", "layout");
  redirect(`/posts/${result.postId}`);
}

const SESSION_ENDED = "Your session ended. Sign in again to keep going.";

const NOTE_COPY = {
  not_found: "This trip isn't available anymore.",
  invalid_body: "Write something first: up to 2,000 characters.",
  rate_limited:
    "That's a lot of notes in a short time. Take a breath and try again a little later.",
  unauthorized: SESSION_ENDED,
  unknown: "Something went wrong, so the note wasn't pinned. Please try again.",
} as const;

const DELETE_COPY = {
  not_found: "This post isn't available anymore.",
  forbidden: "Only the person who wrote it can delete it.",
  unauthorized: SESSION_ENDED,
  unknown: "Something went wrong. Please try again.",
} as const;

const POSTCARD_COPY = {
  no_photo: "Add at least one photo.",
  not_found: "This trip isn't available anymore.",
  invalid_body: "Write a caption: up to 220 characters.",
  invalid_photo: "One of the photos didn't come through. Remove it and add it again.",
  too_many_photos: "Up to ten photos fit on one postcard.",
  invalid_alt: "Keep each photo description under 250 characters, on one line.",
  invalid_moment: "That moment isn't on the itinerary anymore. Pick another.",
  trip_not_public: "This trip isn't public, so its postcards can't be. Pick another audience.",
  rate_limited: "That's a lot of posts in a short time. Try again a little later.",
  unauthorized: SESSION_ENDED,
  unknown: "Something went wrong, so the postcard wasn't sent. Please try again.",
} as const;
