import { v } from "convex/values";

import type { Doc, Id } from "../_generated/dataModel";
import type { MutationCtx, QueryCtx } from "../_generated/server";
import { profileOf } from "./auth";
import { dropImage, imageUrl } from "./media";
import { blockedPeople, follows } from "./people";
import { hasReported } from "./reports";
import { isTripMember, iso, tripMemberRows } from "./trips";
import { postAudience } from "../schema";

type Ctx = QueryCtx | MutationCtx;

const nullable = <T extends ReturnType<typeof v.string>>(x: T) => v.union(x, v.null());

/**
 * Whether `viewerId` may read a post (ADR 0004). The one rule every read,
 * comment and reaction goes through:
 * - its author, always;
 * - nobody else once it's taken down, or hidden after three reports;
 * - the trip's members, whatever the audience, even across a block;
 * - then its audience: the author's followers, or anyone signed in for a
 *   public post, which counts only while the trip itself is public. A block
 *   either way ends both.
 */
export async function canSeePost(
  ctx: Ctx,
  post: Doc<"tripPosts">,
  viewerId: Id<"users"> | null,
): Promise<boolean> {
  if (viewerId === null) return false;
  if (post.authorId === viewerId) return true;
  if (post.takenDownAt !== undefined || post.hiddenAt !== undefined) return false;
  if (await isTripMember(ctx, post.tripId, viewerId)) return true;
  const audience = post.audience ?? "trip";
  if (audience === "trip") return false;
  if ((await blockedPeople(ctx, viewerId)).has(post.authorId)) return false;
  if (await follows(ctx, viewerId, post.authorId)) return true;
  return audience === "public" && (await ctx.db.get(post.tripId))?.visibility === "public";
}

export const postRow = v.object({
  id: v.string(),
  author_id: v.string(),
  author_handle: v.string(),
  author_display_name: v.string(),
  author_avatar_url: nullable(v.string()),
  body: v.string(),
  audience: postAudience,
  photos: v.array(
    v.object({
      id: v.string(),
      url: v.string(),
      alt: v.string(),
      width: v.union(v.number(), v.null()),
      height: v.union(v.number(), v.null()),
    }),
  ),
  /** The itinerary moment it's tagged to. */
  moment: nullable(v.string()),
  /** `null` when the reader may see the post but not the trip it's from. */
  trip: v.union(
    v.null(),
    v.object({
      id: v.string(),
      name: v.string(),
      start_date: nullable(v.string()),
      end_date: nullable(v.string()),
      destination: nullable(v.string()),
      stamp: nullable(v.string()),
      member_count: v.number(),
    }),
  ),
  reactions: v.object({ join: v.number(), save: v.number(), wow: v.number() }),
  my_reactions: v.array(v.string()),
  comment_count: v.number(),
  created_at: v.string(),
  is_own: v.boolean(),
  taken_down: v.boolean(),
  under_review: v.boolean(),
  reported_by_me: v.boolean(),
});

/** A post as a row. The caller has checked `canSeePost`. */
export async function toPostRow(ctx: Ctx, post: Doc<"tripPosts">, viewerId: Id<"users">) {
  const author = await profileOf(ctx, post.authorId);
  if (author === null) return null;
  const [trip, member, moment, avatar, reported, photos, mine] = await Promise.all([
    ctx.db.get(post.tripId),
    isTripMember(ctx, post.tripId, viewerId),
    post.momentId ? ctx.db.get(post.momentId) : null,
    imageUrl(ctx, author.avatarImageId),
    hasReported(ctx, viewerId, "trip_post", post._id),
    photoRows(ctx, post),
    ctx.db
      .query("reactions")
      .withIndex("by_post_user", (q) => q.eq("postId", post._id).eq("userId", viewerId))
      .take(3),
  ]);
  // A private or unlisted trip's name and address stay with its members.
  const showTrip = trip !== null && (member || trip.visibility === "public");
  return {
    id: post._id as string,
    author_id: post.authorId as string,
    author_handle: author.handle,
    author_display_name: author.displayName,
    author_avatar_url: avatar,
    body: post.body,
    audience: post.audience ?? ("trip" as const),
    photos,
    moment: showTrip ? (moment?.title ?? null) : null,
    trip: showTrip
      ? {
          id: trip._id as string,
          name: trip.name,
          start_date: trip.startDate ?? null,
          end_date: trip.endDate ?? null,
          destination: trip.destination ?? null,
          stamp: trip.stamp ?? null,
          member_count: (await tripMemberRows(ctx, trip._id)).length,
        }
      : null,
    reactions: post.reactions ?? { join: 0, save: 0, wow: 0 },
    my_reactions: mine.map((reaction) => reaction.kind as string),
    comment_count: post.commentCount ?? 0,
    created_at: iso(post._creationTime),
    is_own: post.authorId === viewerId,
    taken_down: post.takenDownAt !== undefined,
    under_review: post.hiddenAt !== undefined && post.takenDownAt === undefined,
    reported_by_me: reported,
  };
}

export async function photoRows(ctx: Ctx, post: Doc<"tripPosts">) {
  const rows = await Promise.all(
    (post.photos ?? []).map(async ({ imageId, alt }) => {
      const image = await ctx.db.get(imageId);
      const url = image ? await ctx.storage.getUrl(image.storageId) : null;
      return image && url
        ? {
            id: imageId as string,
            url,
            alt,
            width: image.width ?? null,
            height: image.height ?? null,
          }
        : null;
    }),
  );
  return rows.filter((row) => row !== null);
}

/** Delete a post with everything hanging off it. Reports keep their copy. */
export async function deletePost(ctx: MutationCtx, post: Doc<"tripPosts">) {
  for (const { imageId } of post.photos ?? []) await dropImage(ctx, imageId);
  const comments = await ctx.db
    .query("comments")
    .withIndex("by_post", (q) => q.eq("postId", post._id))
    .take(2000);
  const reactions = await ctx.db
    .query("reactions")
    .withIndex("by_post_user", (q) => q.eq("postId", post._id))
    .take(2000);
  for (const row of [...comments, ...reactions]) await ctx.db.delete(row._id);
  await ctx.db.delete(post._id);
}
