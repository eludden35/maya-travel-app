import "server-only";

import { api } from "@/convex/_generated/api";
import { readQuery, runMutation } from "@/lib/convex/server";
import { statusFailure, statusResult, type Failure } from "@/lib/rpc-result";

/**
 * Server-only helpers for text posts inside a trip, and for reporting them
 * (Bead tripplanner-2o5.6).
 *
 * Backed by convex/posts.ts. A trip's posts are for its members only,
 * whatever the trip's visibility. Each write function checks who is calling,
 * validates, charges its rate limit (`post` and `post_daily`, or `report`)
 * in the same transaction, and answers with a status that becomes a result
 * union here.
 *
 * Reads throw `DataAccessError` when a call fails, so an outage doesn't
 * look like a trip with no posts.
 */

export type TripPost = {
  id: string;
  author_id: string;
  author_handle: string;
  author_display_name: string;
  body: string;
  created_at: string;
  is_own: boolean;
  taken_down: boolean;
  reported_by_me: boolean;
};

/** How many posts the trip page shows at a time. */
export const TRIP_POSTS_PAGE_SIZE = 50;

export type TripPostsPage = { posts: TripPost[]; hasOlder: boolean };

export type CreateTripPostResult =
  | { ok: true; postId: string }
  | {
      ok: false;
      error:
        | "not_found"
        | "invalid_body"
        | "rate_limited"
        | "unauthorized"
        | "unknown";
    };

export type DeleteTripPostResult =
  | { ok: true }
  | {
      ok: false;
      error: "not_found" | "forbidden" | "unauthorized" | "unknown";
    };

export type ReportTripPostResult =
  | { ok: true }
  | {
      ok: false;
      error:
        | "not_found"
        | "own_post"
        | "already_reported"
        | "invalid_reason"
        | "invalid_note"
        | "rate_limited"
        | "unauthorized"
        | "unknown";
    };

/**
 * A page of a trip's posts, newest first: the newest page, or the one after
 * `before` (the oldest post of the page before it). Empty unless the viewer
 * is a member. A post taken down after a report is left out, except for its
 * author, who gets it marked `taken_down`. Author names show across a block
 * between members (founder decision Q5).
 */
export async function getTripPosts(
  tripId: string,
  before?: string,
): Promise<TripPostsPage> {
  // One more than a page, to know whether there's an older one.
  const rows = await readQuery(
    api.posts.tripPosts,
    { tripId, before: before ?? null, limit: TRIP_POSTS_PAGE_SIZE + 1 },
    "getTripPosts",
  );
  return {
    posts: rows.slice(0, TRIP_POSTS_PAGE_SIZE),
    hasOlder: rows.length > TRIP_POSTS_PAGE_SIZE,
  };
}

/** Post `body` in a trip the caller belongs to. The RPC trims and checks it. */
export async function createTripPost(
  tripId: string,
  body: string,
): Promise<CreateTripPostResult> {
  const result = await runMutation(api.posts.create, { tripId, body }, "createTripPost");
  if (result?.status === "ok" && result.postId) {
    return { ok: true, postId: result.postId };
  }
  return statusFailure("createTripPost", result?.status ?? null, CREATE_TRIP_POST_ERRORS);
}

/** Delete one of the caller's own posts. Nobody else can (founder decision Q1). */
export async function deleteTripPost(
  postId: string,
): Promise<DeleteTripPostResult> {
  const status = await runMutation(api.posts.remove, { postId }, "deleteTripPost");
  return statusResult("deleteTripPost", status, DELETE_TRIP_POST_ERRORS);
}

/**
 * Report someone else's post to the moderators. Its author isn't told, and
 * only the reporter and moderators can read the report.
 */
export async function reportTripPost(
  postId: string,
  reason: string,
  note: string | null,
): Promise<ReportTripPostResult> {
  const status = await runMutation(api.posts.report, { postId, reason, note }, "reportTripPost");
  return statusResult("reportTripPost", status, REPORT_TRIP_POST_ERRORS);
}

const CREATE_TRIP_POST_ERRORS: readonly Failure<CreateTripPostResult>[] = [
  "not_found",
  "invalid_body",
  "rate_limited",
  "unauthorized",
];
const DELETE_TRIP_POST_ERRORS: readonly Failure<DeleteTripPostResult>[] = [
  "not_found",
  "forbidden",
  "unauthorized",
];
const REPORT_TRIP_POST_ERRORS: readonly Failure<ReportTripPostResult>[] = [
  "not_found",
  "own_post",
  "already_reported",
  "invalid_reason",
  "invalid_note",
  "rate_limited",
  "unauthorized",
];
