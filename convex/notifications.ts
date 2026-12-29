import { v } from "convex/values";

import type { Doc, Id } from "./_generated/dataModel";
import { mutation, query, type QueryCtx } from "./_generated/server";
import { currentUserId, profileOf } from "./lib/auth";
import { imageUrl } from "./lib/media";
import { hiddenPeople } from "./lib/people";
import { canSeePost } from "./lib/posts";
import { isTripMember, iso } from "./lib/trips";
import { notificationCategory, notificationKind } from "./schema";

/** Alerts, written by `notify` (convex/lib/notify.ts). Only their owner reads them. */

const row = v.object({
  id: v.string(),
  kind: notificationKind,
  category: notificationCategory,
  /** Who did it last; `null` for the moderators. */
  actor: v.union(
    v.null(),
    v.object({
      id: v.string(),
      handle: v.string(),
      display_name: v.string(),
      avatar_url: v.union(v.string(), v.null()),
    }),
  ),
  /** How many other people did the same. */
  others: v.number(),
  /** How many times it happened. */
  count: v.number(),
  post: v.union(v.null(), v.object({ id: v.string(), body: v.string() })),
  trip: v.union(v.null(), v.object({ id: v.string(), name: v.string() })),
  read: v.boolean(),
  updated_at: v.string(),
});

/**
 * What a notification is about, as it stands now; `null` when it's gone or
 * out of the reader's reach: a deleted post, a trip they left, someone who
 * is blocked since.
 */
async function toRow(
  ctx: QueryCtx,
  n: Doc<"notifications">,
  hidden: Set<Id<"users">>,
) {
  const actorIds = n.category === "social" ? n.actorIds.filter((id) => !hidden.has(id)) : n.actorIds;
  // The latest one who's still here: people delete their accounts.
  let actor: Doc<"profiles"> | null = null;
  for (const id of actorIds) if ((actor = await profileOf(ctx, id)) !== null) break;
  if (actor === null && n.kind !== "taken_down") return null;

  let post = null;
  if (n.postId) {
    const doc = await ctx.db.get(n.postId);
    if (doc === null || !(await canSeePost(ctx, doc, n.userId))) return null;
    post = { id: doc._id as string, body: doc.body.slice(0, 120) };
  }
  let trip = null;
  if (n.tripId) {
    const doc = await ctx.db.get(n.tripId);
    if (doc === null || !(await isTripMember(ctx, doc._id, n.userId))) return null;
    trip = { id: doc._id as string, name: doc.name };
  }
  return {
    id: n._id as string,
    kind: n.kind,
    category: n.category,
    actor: actor
      ? {
          id: actor.userId as string,
          handle: actor.handle,
          display_name: actor.displayName,
          avatar_url: await imageUrl(ctx, actor.avatarImageId),
        }
      : null,
    others: Math.max(0, actorIds.length - 1),
    count: n.count,
    post,
    trip,
    read: n.read,
    updated_at: iso(n.updatedAt),
  };
}

/** The latest 60, newest first, in one category or all of them. */
export const list = query({
  args: { category: v.optional(notificationCategory) },
  returns: v.array(row),
  handler: async (ctx, { category }) => {
    const userId = await currentUserId(ctx);
    if (userId === null) return [];
    const latest = category
      ? await ctx.db
          .query("notifications")
          .withIndex("by_user_category", (q) => q.eq("userId", userId).eq("category", category))
          .order("desc")
          .take(60)
      : await ctx.db
          .query("notifications")
          .withIndex("by_user", (q) => q.eq("userId", userId))
          .order("desc")
          .take(60);
    const hidden = await hiddenPeople(ctx, userId);
    const rows = await Promise.all(latest.map((n) => toRow(ctx, n, hidden)));
    return rows.filter((r) => r !== null);
  },
});

/** Unread alerts (up to 20) and messages, for the badges in the top bar. */
export const unread = query({
  args: {},
  returns: v.object({ notifications: v.number(), messages: v.number() }),
  handler: async (ctx) => {
    const userId = await currentUserId(ctx);
    if (userId === null) return { notifications: 0, messages: 0 };
    const [alerts, inboxes, hidden] = await Promise.all([
      ctx.db
        .query("notifications")
        .withIndex("by_user_read", (q) => q.eq("userId", userId).eq("read", false))
        .order("desc")
        .take(20),
      ctx.db
        .query("conversationMembers")
        .withIndex("by_user_unread", (q) => q.eq("userId", userId).gt("unread", 0))
        .take(100),
      hiddenPeople(ctx, userId),
    ]);
    const rows = await Promise.all(alerts.map((n) => toRow(ctx, n, hidden)));
    return {
      notifications: rows.filter((r) => r !== null).length,
      messages: inboxes.reduce((sum, inbox) => sum + inbox.unread, 0),
    };
  },
});

/** Mark everything up to `before` read: what the page was showing. */
export const markRead = mutation({
  args: { before: v.number() },
  returns: v.null(),
  handler: async (ctx, { before }) => {
    const userId = await currentUserId(ctx);
    if (userId === null) return null;
    for (const n of await ctx.db
      .query("notifications")
      .withIndex("by_user_read", (q) =>
        q.eq("userId", userId).eq("read", false).lte("updatedAt", before),
      )
      .take(500)) {
      await ctx.db.patch(n._id, { read: true });
    }
    return null;
  },
});
