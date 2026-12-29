import "server-only";

import { api } from "@/convex/_generated/api";
import { readQuery, runMutation } from "@/lib/convex/server";

/**
 * Server-only follow-graph helpers (Bead tripplanner-s3a.2), backed by
 * convex/social.ts. Follows are public; the follower is always the signed-in
 * user, and a block either way makes a follow `unavailable`.
 */

export type FollowResult =
  | { ok: true }
  | {
      ok: false;
      error:
        | "already_following"
        | "cannot_self_follow"
        | "profile_not_found"
        | "unavailable"
        | "unauthorized"
        | "unknown";
    };

export type UnfollowResult =
  | { ok: true }
  | { ok: false; error: "unauthorized" | "unknown" };

const FOLLOW_ERRORS = [
  "already_following",
  "cannot_self_follow",
  "profile_not_found",
  "unavailable",
  "unauthorized",
] as const;

export async function followProfile(followeeId: string): Promise<FollowResult> {
  const status = await runMutation(api.social.follow, { profileId: followeeId }, "followProfile");
  if (status === "ok") return { ok: true };
  const known = FOLLOW_ERRORS.find((code) => code === status);
  return { ok: false, error: known ?? "unknown" };
}

export async function unfollowProfile(followeeId: string): Promise<UnfollowResult> {
  const status = await runMutation(api.social.unfollow, { profileId: followeeId }, "unfollowProfile");
  if (status === "ok") return { ok: true };
  return { ok: false, error: status === "unauthorized" ? "unauthorized" : "unknown" };
}

export async function isFollowing(followerId: string, followeeId: string): Promise<boolean> {
  return await readQuery(api.social.isFollowing, { followerId, followeeId }, "isFollowing");
}

export async function getFollowCounts(
  profileId: string,
): Promise<{ followers: number; following: number }> {
  return await readQuery(api.social.followCounts, { profileId }, "getFollowCounts");
}
