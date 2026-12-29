import "server-only";

import { api } from "@/convex/_generated/api";
import { readQuery, runMutation } from "@/lib/convex/server";
import { statusResult, type Failure } from "@/lib/rpc-result";

/** Comments and reactions on posts, backed by convex/comments.ts. */

export type Comment = {
  id: string;
  author_id: string;
  author_handle: string;
  author_display_name: string;
  author_avatar_url: string | null;
  body: string;
  created_at: string;
  is_own: boolean;
  can_delete: boolean;
  taken_down: boolean;
  under_review: boolean;
  reported_by_me: boolean;
};

export type CommentResult =
  | { ok: true }
  | {
      ok: false;
      error: "not_found" | "forbidden" | "invalid_body" | "rate_limited" | "unauthorized" | "unknown";
    };

const COMMENT_ERRORS: readonly Failure<CommentResult>[] = [
  "not_found",
  "forbidden",
  "invalid_body",
  "rate_limited",
  "unauthorized",
];

/** Oldest first. Empty when the viewer can't see the post. */
export async function listComments(postId: string): Promise<Comment[]> {
  return await readQuery(api.comments.list, { postId }, "listComments");
}

export async function addComment(postId: string, body: string): Promise<CommentResult> {
  const status = await runMutation(api.comments.add, { postId, body }, "addComment");
  return statusResult("addComment", status, COMMENT_ERRORS);
}

export async function removeComment(commentId: string): Promise<CommentResult> {
  const status = await runMutation(api.comments.remove, { commentId }, "removeComment");
  return statusResult("removeComment", status, COMMENT_ERRORS);
}

export async function setReaction(postId: string, kind: ReactionKind, on: boolean): Promise<CommentResult> {
  const status = await runMutation(api.comments.react, { postId, kind, on }, "setReaction");
  return statusResult("setReaction", status, COMMENT_ERRORS);
}

export type ReactionKind = "join" | "save" | "wow";
