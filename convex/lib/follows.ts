import type { Id } from "../_generated/dataModel";
import type { MutationCtx, QueryCtx } from "../_generated/server";

/** Followers and following, each counted up to 8,000. */
export async function countFollows(
  ctx: QueryCtx | MutationCtx,
  profileId: Id<"users">,
): Promise<{ followers: number; following: number }> {
  const [followers, following] = await Promise.all([
    ctx.db
      .query("follows")
      .withIndex("by_followee", (q) => q.eq("followeeId", profileId))
      .take(8000),
    ctx.db
      .query("follows")
      .withIndex("by_follower_followee", (q) => q.eq("followerId", profileId))
      .take(8000),
  ]);
  return { followers: followers.length, following: following.length };
}
