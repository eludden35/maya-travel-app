import type { Id } from "../_generated/dataModel";
import type { MutationCtx, QueryCtx } from "../_generated/server";

type Ctx = QueryCtx | MutationCtx;

export async function follows(
  ctx: Ctx,
  followerId: Id<"users">,
  followeeId: Id<"users">,
): Promise<boolean> {
  const edge = await ctx.db
    .query("follows")
    .withIndex("by_follower_followee", (q) =>
      q.eq("followerId", followerId).eq("followeeId", followeeId),
    )
    .unique();
  return edge !== null;
}

/** Everyone in a block with `userId`, either way. */
export async function blockedPeople(ctx: Ctx, userId: Id<"users">): Promise<Set<Id<"users">>> {
  const [mine, theirs] = await Promise.all([
    ctx.db
      .query("blocks")
      .withIndex("by_blocker_blocked", (q) => q.eq("blockerId", userId))
      .take(5000),
    ctx.db
      .query("blocks")
      .withIndex("by_blocked", (q) => q.eq("blockedId", userId))
      .take(5000),
  ]);
  return new Set([...mine.map((b) => b.blockedId), ...theirs.map((b) => b.blockerId)]);
}

/** People kept out of `userId`'s feed: blocks either way, and their mutes. */
export async function hiddenPeople(ctx: Ctx, userId: Id<"users">): Promise<Set<Id<"users">>> {
  const hidden = await blockedPeople(ctx, userId);
  const mutes = await ctx.db
    .query("mutes")
    .withIndex("by_muter_muted", (q) => q.eq("muterId", userId))
    .take(5000);
  for (const mute of mutes) hidden.add(mute.mutedId);
  return hidden;
}
