import "server-only";

import { api } from "@/convex/_generated/api";
import { readQuery, runMutation } from "@/lib/convex/server";
import { statusFailure, statusResult, type Failure } from "@/lib/rpc-result";

/**
 * Server-only helpers for posts: trip notes and photo postcards, one kind of
 * row (ADR 0004). Backed by convex/posts.ts, which decides who may see what
 * and charges the `post` and `report` limits.
 *
 * Reads throw `DataAccessError` when a call fails, so an outage doesn't
 * look like a trip with no posts.
 */

export type PostAudience = "trip" | "followers" | "public";

export type Post = {
  id: string;
  author_id: string;
  author_handle: string;
  author_display_name: string;
  author_avatar_url: string | null;
  body: string;
  audience: PostAudience;
  /** None on a note. */
  photos: { id: string; url: string; alt: string; width: number | null; height: number | null }[];
  moment: string | null;
  /** `null` when the viewer may see the post but not the trip it's from. */
  trip: {
    id: string;
    name: string;
    start_date: string | null;
    end_date: string | null;
    destination: string | null;
    stamp: string | null;
    member_count: number;
  } | null;
  reactions: { join: number; save: number; wow: number };
  my_reactions: string[];
  comment_count: number;
  created_at: string;
  is_own: boolean;
  taken_down: boolean;
  /** Hidden from everyone else while a moderator looks at its reports. */
  under_review: boolean;
  reported_by_me: boolean;
};

/** How many posts the trip page shows at a time. */
export const TRIP_POSTS_PAGE_SIZE = 50;

export type TripPostsPage = { posts: Post[]; hasOlder: boolean };

export type CreateTripPostResult =
  | { ok: true; postId: string }
  | {
      ok: false;
      error:
        | "not_found"
        | "invalid_body"
        | "invalid_photo"
        | "too_many_photos"
        | "invalid_alt"
        | "invalid_moment"
        | "trip_not_public"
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

export type FeedPage = { posts: Post[]; next: number | null };

/** The viewer's feed, newest first; `next` is the cursor for older posts. */
export async function getFeed(before: number | null): Promise<FeedPage> {
  return await readQuery(api.posts.feed, { before }, "getFeed");
}

/** `null` when it doesn't exist or the viewer may not see it. */
export async function getPost(postId: string): Promise<Post | null> {
  return await readQuery(api.posts.get, { postId }, "getPost");
}

export async function listProfilePosts(profileId: string): Promise<Post[]> {
  return await readQuery(api.posts.byAuthor, { profileId }, "listProfilePosts");
}

/** What the viewer pressed Save on, latest first. */
export async function listSavedPosts(): Promise<Post[]> {
  return await readQuery(api.posts.saved, {}, "listSavedPosts");
}

/** Post in a trip the caller belongs to: a note, or a postcard with photos. */
export async function createTripPost(
  tripId: string,
  body: string,
  postcard: {
    audience?: PostAudience;
    photos?: { imageId: string; alt: string }[];
    momentId?: string | null;
  } = {},
): Promise<CreateTripPostResult> {
  const result = await runMutation(api.posts.create, { tripId, body, ...postcard }, "createTripPost");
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

const CREATE_TRIP_POST_ERRORS: readonly Failure<CreateTripPostResult>[] = [
  "not_found",
  "invalid_body",
  "invalid_photo",
  "too_many_photos",
  "invalid_alt",
  "invalid_moment",
  "trip_not_public",
  "rate_limited",
  "unauthorized",
];
const DELETE_TRIP_POST_ERRORS: readonly Failure<DeleteTripPostResult>[] = [
  "not_found",
  "forbidden",
  "unauthorized",
];
