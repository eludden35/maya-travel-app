import { getAuthUserId } from "@convex-dev/auth/server";

import type { Doc, Id } from "../_generated/dataModel";
import type { MutationCtx, QueryCtx } from "../_generated/server";

type Ctx = QueryCtx | MutationCtx;

/**
 * The signed-in user, or `null`. The one place that reads the caller's
 * identity: every function derives "who is asking" from here, never from an
 * argument (the Convex equivalent of `auth.uid()` in the old RLS policies).
 */
export async function currentUserId(ctx: Ctx): Promise<Id<"users"> | null> {
  return await getAuthUserId<"users">(ctx);
}

/** The caller's profile, or `null` when signed out or not onboarded. */
export async function currentProfile(ctx: Ctx): Promise<Doc<"profiles"> | null> {
  const userId = await currentUserId(ctx);
  return userId === null ? null : await profileOf(ctx, userId);
}

export async function profileOf(
  ctx: Ctx,
  userId: Id<"users">,
): Promise<Doc<"profiles"> | null> {
  return await ctx.db
    .query("profiles")
    .withIndex("by_user", (q) => q.eq("userId", userId))
    .unique();
}

/** Whether the caller is a moderator. */
export async function callerIsModerator(ctx: Ctx): Promise<boolean> {
  return (await currentProfile(ctx))?.isModerator === true;
}
