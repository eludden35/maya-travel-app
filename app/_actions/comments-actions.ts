"use server";

import { revalidatePath } from "next/cache";

import type { ConfirmState } from "@/app/_actions/trips-actions";
import { addComment, removeComment, setReaction, type ReactionKind } from "@/lib/comments";
import { readPostBody } from "@/lib/post-fields";
import { isRecordId } from "@/lib/record-id";

export type CommentFormState = {
  error: string | null;
  /** Counts comments sent, so the box knows to clear itself. */
  sent: number;
};

export async function addCommentAction(
  postId: string,
  previous: CommentFormState,
  formData: FormData,
): Promise<CommentFormState> {
  if (!isRecordId(postId)) return { ...previous, error: COPY.not_found };
  const result = await addComment(postId, readPostBody(formData));
  if (!result.ok) return { ...previous, error: COPY[result.error] };
  revalidatePath(`/posts/${postId}`);
  return { error: null, sent: previous.sent + 1 };
}

export async function removeCommentAction(postId: string, commentId: string): Promise<ConfirmState> {
  if (!isRecordId(commentId)) return { error: COPY.not_found };
  const result = await removeComment(commentId);
  // One that's already gone is gone either way.
  if (!result.ok && result.error !== "not_found") return { error: COPY[result.error] };
  revalidatePath(`/posts/${postId}`);
  return { error: null };
}

/** Answers whether it worked; the button puts itself back when it didn't. */
export async function reactAction(postId: string, kind: ReactionKind, on: boolean): Promise<boolean> {
  if (!isRecordId(postId)) return false;
  return (await setReaction(postId, kind, on)).ok;
}

const COPY = {
  not_found: "You can't comment on this post anymore.",
  forbidden: "Only the person who wrote it can delete it.",
  invalid_body: "Write something first: up to 500 characters.",
  rate_limited: "That's a lot of comments in a short time. Try again a little later.",
  unauthorized: "Your session ended. Sign in again to keep going.",
  unknown: "Something went wrong. Please try again.",
} as const;
