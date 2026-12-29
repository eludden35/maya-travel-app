import "server-only";

import { redirect } from "next/navigation";

import { api } from "@/convex/_generated/api";
import { isAuthenticatedNextjs } from "@/lib/convex/auth";
import { readQuery, runMutation } from "@/lib/convex/server";
import { CURRENT_TOS_VERSION } from "@/lib/legal";
import { maskIp, truncateUserAgent } from "@/lib/tos";

/**
 * Server-only Profile helpers.
 *
 * The Profile (Bead tripplanner-s3a.1) is the public identity of a signed-in
 * user. New users sign in, then get gated to `/onboarding/handle` by
 * `requireProfile()` until they pick a handle and a display name.
 *
 * Profiles are created only by `profiles.completeOnboarding`
 * (convex/profiles.ts), which writes the profile and the ToS acceptance in
 * one transaction. A person can change only their display name, bio and
 * discoverability.
 */

export type ProfileRow = {
  id: string;
  handle: string;
  display_name: string;
  bio: string | null;
  is_moderator: boolean;
  is_discoverable: boolean;
  avatar_url: string | null;
  created_at: string;
  updated_at: string;
};

export type DiscoverableProfile = Pick<
  ProfileRow,
  "id" | "handle" | "display_name" | "bio" | "avatar_url"
> & { isFollowing: boolean };

export type CompleteOnboardingResult =
  | { ok: true }
  | {
      ok: false;
      error:
        | "already_onboarded"
        | "invite_required"
        | "invalid_handle"
        | "invalid_display_name"
        | "invalid_tos_version"
        | "handle_taken"
        | "rate_limited"
        | "unauthorized"
        | "unknown";
    };

export type UpdateProfileResult =
  | { ok: true }
  | { ok: false; error: "invalid_display_name" | "invalid_bio" | "unauthorized" | "unknown" };

const ONBOARDING_ERRORS = new Set<string>([
  "already_onboarded",
  "invite_required",
  "invalid_handle",
  "invalid_display_name",
  "invalid_tos_version",
  "handle_taken",
  "rate_limited",
  "unauthorized",
]);

/** Whether the request carries a valid session (verified by Convex). */
export async function isSignedIn(): Promise<boolean> {
  return await isAuthenticatedNextjs();
}

/**
 * The signed-in user: their verified address and profile, or `null` when
 * signed out. Throws `DataAccessError` if the read fails.
 */
export async function getViewer(): Promise<{
  userId: string;
  email: string | null;
  profile: ProfileRow | null;
} | null> {
  return await readQuery(api.profiles.viewer, {}, "getViewer");
}

/**
 * The Profile of the signed-in user. `null` if signed out or not yet
 * onboarded; throws `DataAccessError` if the read itself fails.
 */
export async function getCurrentProfile(): Promise<ProfileRow | null> {
  return await readQuery(api.profiles.me, {}, "getCurrentProfile");
}

/**
 * Authenticated server components call this at the top of their render to
 * enforce that the user has completed onboarding. Returns the Profile if
 * present; otherwise redirects to `/onboarding/handle` and never returns.
 */
export async function requireProfile(): Promise<ProfileRow> {
  const profile = await getCurrentProfile();
  if (!profile) {
    redirect("/onboarding/handle");
  }
  return profile;
}

/**
 * `requireProfile` for pages people reach from a link, such as a trip: a
 * signed-out visitor goes to sign-in first, before anything on the page
 * loads, and lands back on `path` afterwards (the sign-in flow checks it
 * with `safeNextPath`).
 */
export async function requireProfileFor(path: string): Promise<ProfileRow> {
  if (!(await isSignedIn())) {
    redirect(`/auth/sign-in?next=${encodeURIComponent(path)}`);
  }
  return requireProfile();
}

/**
 * Whether the signed-in user may finish onboarding while Jettison is
 * invite-only: their address is allow-listed, or they hold a live trip
 * invite from an allow-listed account (tripplanner-2o5.1).
 */
export async function canCompleteOnboarding(
  inviteToken: string | null = null,
): Promise<boolean> {
  return await readQuery(
    api.profiles.canCompleteOnboarding,
    { inviteToken },
    "canCompleteOnboarding",
  );
}

/**
 * Server Action body: create the current user's profile and record their
 * acceptance of `CURRENT_TOS_VERSION`, atomically. The function validates
 * and rate-limits (`handle_create`); `ip` and `userAgent` are the raw
 * request header values and are masked here before they leave the server.
 * With a live `inviteToken` it also joins that trip in the same transaction,
 * and lets in an address that isn't allow-listed.
 */
export async function completeOnboarding(input: {
  handle: string;
  displayName: string;
  ip: string | null;
  userAgent: string | null;
  inviteToken: string | null;
}): Promise<CompleteOnboardingResult> {
  const status = await runMutation(
    api.profiles.completeOnboarding,
    {
      handle: input.handle,
      displayName: input.displayName,
      tosVersion: CURRENT_TOS_VERSION,
      ip: maskIp(input.ip),
      userAgent: truncateUserAgent(input.userAgent),
      inviteToken: input.inviteToken,
    },
    "completeOnboarding",
  );
  if (status === "ok") {
    return { ok: true };
  }
  if (status !== null && ONBOARDING_ERRORS.has(status)) {
    return {
      ok: false,
      error: status as Exclude<CompleteOnboardingResult, { ok: true }>["error"],
    };
  }
  if (status !== null) {
    console.error("completeOnboarding returned an unexpected status", status);
  }
  return { ok: false, error: "unknown" };
}

/**
 * Server Action: update the current user's display name, bio or
 * discoverability. Handles cannot change at MVP (reclaim/squat hazard — own
 * Bead); `is_moderator` is set only by an administrator.
 */
export async function updateProfile(input: {
  displayName?: string;
  bio?: string | null;
  isDiscoverable?: boolean;
}): Promise<UpdateProfileResult> {
  const status = await runMutation(api.profiles.update, input, "updateProfile");
  switch (status) {
    case "ok":
      return { ok: true };
    case "invalid_display_name":
    case "invalid_bio":
    case "unauthorized":
      return { ok: false, error: status };
    default:
      return { ok: false, error: "unknown" };
  }
}

/**
 * Up to `limit` other discoverable profiles, newest first, each with whether
 * the viewer already follows it: the home page's "People to follow" (Bead
 * tripplanner-s3a.2). `opts.excludeIds` drops more ids, e.g. the profiles
 * the viewer blocked; profiles that blocked the viewer never appear.
 */
export async function listDiscoverableProfilesExcluding(
  _viewerId: string,
  limit: number,
  opts: { excludeIds?: string[] } = {},
): Promise<DiscoverableProfile[]> {
  return await readQuery(
    api.profiles.listDiscoverable,
    { limit, excludeIds: opts.excludeIds ?? [] },
    "listDiscoverableProfilesExcluding",
  );
}

/** Use one of the caller's uploads as their profile photo, or `null` for none. */
export async function setAvatar(imageId: string | null): Promise<boolean> {
  return (await runMutation(api.profiles.setAvatar, { imageId }, "setAvatar")) === "ok";
}

/** Someone's profile page. */
export type ProfilePage = Pick<
  ProfileRow,
  "id" | "handle" | "display_name" | "bio" | "avatar_url" | "created_at"
> & {
  followers: number;
  following: number;
  relation: {
    isSelf: boolean;
    isFollowing: boolean;
    followsYou: boolean;
    isBlocking: boolean;
    isMuting: boolean;
    reportedByMe: boolean;
  };
};

/**
 * The profile behind `/profile/[handle]`. `null` when nobody has the handle
 * or that person blocked the viewer; the two look the same on purpose.
 */
export async function getProfileByHandle(handle: string): Promise<ProfilePage | null> {
  return await readQuery(api.profiles.byHandle, { handle }, "getProfileByHandle");
}
