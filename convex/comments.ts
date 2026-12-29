import { v } from "convex/values";

import type { Doc, Id } from "./_generated/dataModel";
import { mutation, query, type MutationCtx } from "./_generated/server";
import { currentUserId, profileOf } from "./lib/auth";
import { imageUrl } from "./lib/media";
import { notify } from "./lib/notify";
import { blockedPeople } from "./lib/people";
import { canSeePost } from "./lib/posts";
import { consumeRateLimit } from "./lib/rateLimit";
import { countComment, fileReport, hasReported, refreshHidden } from "./lib/reports";
import { cleanMultilineText, isValidMultilineText } from "./lib/text";
import { iso, normalizeId } from "./lib/trips";

/**
 * Comments and reactions on posts. Both need the post to be visible to the
 * caller (`canSeePost`) and no block, either way, with its author.
 */

const COMMENT_MAX = 500;

const commentRow = v.object({
  id: v.string(),
  author_id: v.string(),
  author_handle: v.string(),
  author_display_name: v.string(),
  author_avatar_url: v.union(v.string(), v.null()),
  body: v.string(),
  created_at: v.string(),
  is_own: v.boolean(),
  /** Its writer, or whoever wrote the post. */
  can_delete: v.boolean(),
  taken_down: v.boolean(),
  under_review: v.boolean(),
  reported_by_me: v.boolean(),
});

/**
 * A post's comments, oldest first (the latest 200). Nothing from anyone the
 * caller is in a block with; one that's taken down or hidden shows to its
 * writer alone.
 */
export const list = query({
  args: { postId: v.string() },
  returns: v.array(commentRow),
  handler: async (ctx, args) => {
    const userId = await currentUserId(ctx);
    const postId = normalizeId(ctx, "tripPosts", args.postId);
    const post = postId ? await ctx.db.get(postId) : null;
    if (userId === null || post === null || !(await canSeePost(ctx, post, userId))) return [];
    const blocked = await blockedPeople(ctx, userId);
    const comments = await ctx.db
      .query("comments")
      .withIndex("by_post", (q) => q.eq("postId", post._id))
      .order("desc")
      .take(200);
    const rows = [];
    for (const comment of comments.reverse()) {
      const own = comment.authorId === userId;
      const gone = comment.takenDownAt !== undefined || comment.hiddenAt !== undefined;
      if (!own && (gone || blocked.has(comment.authorId))) continue;
      const author = await profileOf(ctx, comment.authorId);
      if (author === null) continue;
      rows.push({
        id: comment._id as string,
        author_id: comment.authorId as string,
        author_handle: author.handle,
        author_display_name: author.displayName,
        author_avatar_url: await imageUrl(ctx, author.avatarImageId),
        body: comment.body,
        created_at: iso(comment._creationTime),
        is_own: own,
        can_delete: own || post.authorId === userId,
        taken_down: comment.takenDownAt !== undefined,
        under_review: comment.hiddenAt !== undefined && comment.takenDownAt === undefined,
        reported_by_me: await hasReported(ctx, userId, "comment", comment._id),
      });
    }
    return rows;
  },
});

/** The post, when the caller may take part in it. */
async function openPost(
  ctx: MutationCtx,
  rawId: string,
  userId: Id<"users">,
): Promise<Doc<"tripPosts"> | null> {
  const postId = normalizeId(ctx, "tripPosts", rawId);
  const post = postId ? await ctx.db.get(postId) : null;
  if (post === null || !(await canSeePost(ctx, post, userId))) return null;
  // Nobody else can see it, so nobody could answer.
  if (post.takenDownAt !== undefined || post.hiddenAt !== undefined) return null;
  if ((await blockedPeople(ctx, userId)).has(post.authorId)) return null;
  return post;
}

export const add = mutation({
  args: { postId: v.string(), body: v.string() },
  returns: v.string(),
  handler: async (ctx, args) => {
    const userId = await currentUserId(ctx);
    if (userId === null || (await profileOf(ctx, userId)) === null) return "unauthorized";
    const post = await openPost(ctx, args.postId, userId);
    if (post === null) return "not_found";
    const body = cleanMultilineText(args.body);
    if (!isValidMultilineText(body, COMMENT_MAX)) return "invalid_body";
    if ((await consumeRateLimit(ctx, userId, "comment")) > 0) return "rate_limited";
    await ctx.db.insert("comments", { postId: post._id, authorId: userId, body });
    await countComment(ctx, post._id, 1);
    await notify(ctx, { userId: post.authorId, kind: "comment", actorId: userId, postId: post._id });
    return "ok";
  },
});

/** Its writer deletes a comment, or whoever wrote the post it's on. */
export const remove = mutation({
  args: { commentId: v.string() },
  returns: v.string(),
  handler: async (ctx, args) => {
    const userId = await currentUserId(ctx);
    if (userId === null) return "unauthorized";
    const commentId = normalizeId(ctx, "comments", args.commentId);
    const comment = commentId ? await ctx.db.get(commentId) : null;
    const post = comment ? await ctx.db.get(comment.postId) : null;
    if (comment === null || post === null || !(await canSeePost(ctx, post, userId))) return "not_found";
    if (comment.authorId !== userId && post.authorId !== userId) return "forbidden";
    await ctx.db.delete(comment._id);
    if (comment.takenDownAt === undefined && comment.hiddenAt === undefined) {
      await countComment(ctx, post._id, -1);
    }
    return "ok";
  },
});

export const report = mutation({
  args: { commentId: v.string(), reason: v.string(), note: v.optional(v.union(v.string(), v.null())) },
  returns: v.string(),
  handler: async (ctx, args) => {
    const userId = await currentUserId(ctx);
    if (userId === null) return "unauthorized";
    const commentId = normalizeId(ctx, "comments", args.commentId);
    const comment = commentId ? await ctx.db.get(commentId) : null;
    const post = comment ? await ctx.db.get(comment.postId) : null;
    if (comment === null || post === null || !(await canSeePost(ctx, post, userId))) return "not_found";
    if (comment.authorId === userId) return "own_post";
    if (comment.takenDownAt !== undefined || comment.hiddenAt !== undefined) return "not_found";
    const status = await fileReport(
      ctx,
      userId,
      {
        targetType: "comment",
        targetId: comment._id,
        tripId: post.tripId,
        authorId: comment.authorId,
        text: comment.body,
      },
      args.reason,
      args.note,
    );
    if (status === "ok") await refreshHidden(ctx, "comment", comment._id);
    return status;
  },
});

const KINDS = ["join", "save", "wow"] as const;

/** Turn one of the caller's reactions on or off. One of each kind per post. */
export const react = mutation({
  args: { postId: v.string(), kind: v.string(), on: v.boolean() },
  returns: v.string(),
  handler: async (ctx, args) => {
    const userId = await currentUserId(ctx);
    if (userId === null || (await profileOf(ctx, userId)) === null) return "unauthorized";
    const kind = KINDS.find((k) => k === args.kind);
    const postId = normalizeId(ctx, "tripPosts", args.postId);
    if (kind === undefined || postId === null) return "not_found";
    const existing = await ctx.db
      .query("reactions")
      .withIndex("by_post_user", (q) => q.eq("postId", postId).eq("userId", userId).eq("kind", kind))
      .unique();
    if (args.on === (existing !== null)) return "ok";
    if (!args.on) {
      // Taking one back always works, even on a post that's out of reach now.
      await ctx.db.delete(existing!._id);
    } else {
      const post = await openPost(ctx, args.postId, userId);
      if (post === null) return "not_found";
      if ((await consumeRateLimit(ctx, userId, "reaction")) > 0) return "rate_limited";
      await ctx.db.insert("reactions", { postId, userId, kind });
      // Saving is private: it's a bookmark, not applause.
      if (kind !== "save") {
        await notify(ctx, { userId: post.authorId, kind: "reaction", actorId: userId, postId });
      }
    }
    const post = (await ctx.db.get(postId))!;
    const counts = post.reactions ?? { join: 0, save: 0, wow: 0 };
    await ctx.db.patch(postId, {
      reactions: { ...counts, [kind]: Math.max(0, counts[kind] + (args.on ? 1 : -1)) },
    });
    return "ok";
  },
});
