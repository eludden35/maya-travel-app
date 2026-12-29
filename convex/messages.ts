import { v } from "convex/values";

import type { Doc, Id } from "./_generated/dataModel";
import { mutation, query, type MutationCtx, type QueryCtx } from "./_generated/server";
import { currentUserId, profileOf } from "./lib/auth";
import { imageUrl } from "./lib/media";
import { blockedPeople } from "./lib/people";
import { consumeRateLimit } from "./lib/rateLimit";
import { fileReport, hasReported } from "./lib/reports";
import { cleanMultilineText, isValidMultilineText } from "./lib/text";
import { blockedEitherWay, isTripMember, iso, normalizeId, tripMemberRows } from "./lib/trips";

/**
 * Direct messages between two people (ADR 0005). Anyone can write to anyone
 * unless one of them blocked the other. Only the two of them can read a
 * conversation; a moderator sees a message only once it's reported. After a
 * block the history stays readable, and nothing new can be sent.
 */

const MESSAGE_MAX = 2000;
const PAGE = 50;

const person = v.object({
  id: v.string(),
  handle: v.string(),
  display_name: v.string(),
  avatar_url: v.union(v.string(), v.null()),
});

async function toPerson(ctx: QueryCtx, profile: Doc<"profiles">) {
  return {
    id: profile.userId as string,
    handle: profile.handle,
    display_name: profile.displayName,
    avatar_url: await imageUrl(ctx, profile.avatarImageId),
  };
}

const pairOf = (a: Id<"users">, b: Id<"users">) => [a, b].sort().join("|");

async function conversationBetween(ctx: QueryCtx | MutationCtx, a: Id<"users">, b: Id<"users">) {
  return await ctx.db
    .query("conversations")
    .withIndex("by_pair", (q) => q.eq("pair", pairOf(a, b)))
    .unique();
}

async function inboxOf(
  ctx: QueryCtx | MutationCtx,
  conversationId: Id<"conversations">,
  userId: Id<"users">,
) {
  return await ctx.db
    .query("conversationMembers")
    .withIndex("by_conversation_user", (q) =>
      q.eq("conversationId", conversationId).eq("userId", userId),
    )
    .unique();
}

/** The trip a message is about, if the reader is on it. */
async function tripFor(ctx: QueryCtx, tripId: Id<"trips"> | undefined, userId: Id<"users">) {
  const trip = tripId ? await ctx.db.get(tripId) : null;
  return trip && (await isTripMember(ctx, trip._id, userId))
    ? { id: trip._id as string, name: trip.name }
    : null;
}
const tripShape = v.union(v.null(), v.object({ id: v.string(), name: v.string() }));

/** The caller's conversations, latest first (at most 100). */
export const inbox = query({
  args: {},
  returns: v.array(
    v.object({
      person,
      last: v.string(),
      last_is_own: v.boolean(),
      trip: tripShape,
      unread: v.number(),
      updated_at: v.string(),
    }),
  ),
  handler: async (ctx) => {
    const userId = await currentUserId(ctx);
    if (userId === null) return [];
    const inboxes = await ctx.db
      .query("conversationMembers")
      .withIndex("by_user_latest", (q) => q.eq("userId", userId))
      .order("desc")
      .take(100);
    const rows = await Promise.all(
      inboxes.map(async (inbox) => {
        const [last, other] = await Promise.all([
          latestVisible(ctx, inbox.conversationId, userId),
          profileOf(ctx, inbox.otherId),
        ]);
        if (last === null || other === null) return null;
        return {
          person: await toPerson(ctx, other),
          last: last.body.slice(0, 140),
          last_is_own: last.senderId === userId,
          trip: await tripFor(ctx, last.tripId, userId),
          unread: inbox.unread,
          updated_at: iso(last._creationTime),
        };
      }),
    );
    return rows.filter((r) => r !== null);
  },
});

/** The newest message its reader can see (a taken-down one shows to its sender). */
async function latestVisible(
  ctx: QueryCtx,
  conversationId: Id<"conversations">,
  userId: Id<"users">,
) {
  for (const message of await ctx.db
    .query("messages")
    .withIndex("by_conversation", (q) => q.eq("conversationId", conversationId))
    .order("desc")
    .take(20)) {
    if (message.takenDownAt === undefined || message.senderId === userId) return message;
  }
  return null;
}

const messageRow = v.object({
  id: v.string(),
  body: v.string(),
  is_own: v.boolean(),
  trip: tripShape,
  taken_down: v.boolean(),
  reported_by_me: v.boolean(),
  created_at: v.string(),
});

/**
 * The conversation with `handle`: the person, the latest messages (oldest
 * first) and whether the caller may write. `null` when there's nobody to
 * write to: no such handle, the caller's own, or a block with no history.
 */
export const thread = query({
  args: { handle: v.string(), before: v.optional(v.union(v.string(), v.null())) },
  returns: v.union(
    v.null(),
    v.object({
      person,
      messages: v.array(messageRow),
      has_older: v.boolean(),
      can_write: v.boolean(),
      /** Trips they're both on, to say what a message is about. */
      shared_trips: v.array(v.object({ id: v.string(), name: v.string() })),
    }),
  ),
  handler: async (ctx, args) => {
    const userId = await currentUserId(ctx);
    if (userId === null || (await profileOf(ctx, userId)) === null) return null;
    const other = await profileByHandle(ctx, args.handle);
    if (other === null || other.userId === userId) return null;
    const [conversation, blocked] = await Promise.all([
      conversationBetween(ctx, userId, other.userId),
      blockedEitherWay(ctx, userId, other.userId),
    ]);
    if (blocked && conversation === null) return null;

    let page: Doc<"messages">[] = [];
    if (conversation !== null) {
      const beforeId = normalizeId(ctx, "messages", args.before);
      const cursor = beforeId ? await ctx.db.get(beforeId) : null;
      const before = cursor?.conversationId === conversation._id ? cursor._creationTime : Infinity;
      page = await ctx.db
        .query("messages")
        .withIndex("by_conversation", (q) =>
          q.eq("conversationId", conversation._id).lt("_creationTime", before),
        )
        .order("desc")
        .take(PAGE + 1);
    }
    const messages = await Promise.all(
      page
        .slice(0, PAGE)
        .reverse()
        .filter((m) => m.takenDownAt === undefined || m.senderId === userId)
        .map(async (m) => ({
          id: m._id as string,
          body: m.body,
          is_own: m.senderId === userId,
          trip: await tripFor(ctx, m.tripId, userId),
          taken_down: m.takenDownAt !== undefined,
          reported_by_me: await hasReported(ctx, userId, "message", m._id),
          created_at: iso(m._creationTime),
        })),
    );
    return {
      person: await toPerson(ctx, other),
      messages,
      has_older: page.length > PAGE,
      can_write: !blocked,
      shared_trips: blocked ? [] : await sharedTrips(ctx, userId, other.userId),
    };
  },
});

async function profileByHandle(ctx: QueryCtx | MutationCtx, handle: string) {
  return await ctx.db
    .query("profiles")
    .withIndex("by_handle", (q) => q.eq("handle", handle.toLowerCase()))
    .first();
}

async function sharedTrips(ctx: QueryCtx, a: Id<"users">, b: Id<"users">) {
  const mine = await ctx.db
    .query("tripMembers")
    .withIndex("by_user", (q) => q.eq("userId", a))
    .order("desc")
    .take(100);
  const shared = [];
  for (const { tripId } of mine) {
    if (!(await isTripMember(ctx, tripId, b))) continue;
    const trip = await ctx.db.get(tripId);
    if (trip) shared.push({ id: trip._id as string, name: trip.name });
  }
  return shared;
}

/** Write to someone, starting the conversation if there isn't one. */
export const send = mutation({
  args: { handle: v.string(), body: v.string(), tripId: v.optional(v.union(v.string(), v.null())) },
  returns: v.string(),
  handler: async (ctx, args) => {
    const userId = await currentUserId(ctx);
    if (userId === null || (await profileOf(ctx, userId)) === null) return "unauthorized";
    const other = await profileByHandle(ctx, args.handle);
    if (other === null || other.userId === userId) return "not_found";
    const otherId = other.userId;
    if (await blockedEitherWay(ctx, userId, otherId)) return "unavailable";
    const body = cleanMultilineText(args.body);
    if (!isValidMultilineText(body, MESSAGE_MAX)) return "invalid_body";
    let tripId: Id<"trips"> | undefined;
    if (args.tripId) {
      const id = normalizeId(ctx, "trips", args.tripId);
      // Only a trip they're both on, so a message never reveals another.
      if (id === null || !(await isTripMember(ctx, id, userId)) || !(await isTripMember(ctx, id, otherId))) {
        return "invalid_trip";
      }
      tripId = id;
    }
    if ((await consumeRateLimit(ctx, userId, "dm")) > 0) return "rate_limited";

    const now = Date.now();
    let conversation = await conversationBetween(ctx, userId, otherId);
    if (conversation === null) {
      const id = await ctx.db.insert("conversations", { pair: pairOf(userId, otherId) });
      for (const [me, them] of [
        [userId, otherId],
        [otherId, userId],
      ] as const) {
        await ctx.db.insert("conversationMembers", {
          conversationId: id,
          userId: me,
          otherId: them,
          unread: 0,
          latestAt: now,
        });
      }
      conversation = (await ctx.db.get(id))!;
    }
    await ctx.db.insert("messages", { conversationId: conversation._id, senderId: userId, body, tripId });
    const [mine, theirs] = await Promise.all([
      inboxOf(ctx, conversation._id, userId),
      inboxOf(ctx, conversation._id, otherId),
    ]);
    // Answering means having read what came before.
    if (mine) await ctx.db.patch(mine._id, { latestAt: now, unread: 0 });
    if (theirs) await ctx.db.patch(theirs._id, { latestAt: now, unread: theirs.unread + 1 });
    return "ok";
  },
});

/** The caller has the conversation with `handle` open. */
export const markRead = mutation({
  args: { handle: v.string() },
  returns: v.null(),
  handler: async (ctx, args) => {
    const userId = await currentUserId(ctx);
    const other = userId ? await profileByHandle(ctx, args.handle) : null;
    if (userId === null || other === null) return null;
    const conversation = await conversationBetween(ctx, userId, other.userId);
    const mine = conversation ? await inboxOf(ctx, conversation._id, userId) : null;
    if (mine && mine.unread > 0) await ctx.db.patch(mine._id, { unread: 0 });
    return null;
  },
});

/** Unsend one of the caller's own messages. A report keeps its copy. */
export const remove = mutation({
  args: { messageId: v.string() },
  returns: v.string(),
  handler: async (ctx, args) => {
    const userId = await currentUserId(ctx);
    if (userId === null) return "unauthorized";
    const messageId = normalizeId(ctx, "messages", args.messageId);
    const message = messageId ? await ctx.db.get(messageId) : null;
    if (message === null || message.senderId !== userId) return "not_found";
    await ctx.db.delete(message._id);
    return "ok";
  },
});

export const report = mutation({
  args: { messageId: v.string(), reason: v.string(), note: v.optional(v.union(v.string(), v.null())) },
  returns: v.string(),
  handler: async (ctx, args) => {
    const userId = await currentUserId(ctx);
    if (userId === null) return "unauthorized";
    const messageId = normalizeId(ctx, "messages", args.messageId);
    const message = messageId ? await ctx.db.get(messageId) : null;
    if (message === null || (await inboxOf(ctx, message.conversationId, userId)) === null) {
      return "not_found";
    }
    if (message.senderId === userId) return "own_post";
    if (message.takenDownAt !== undefined) return "not_found";
    return await fileReport(
      ctx,
      userId,
      {
        targetType: "message",
        targetId: message._id,
        authorId: message.senderId,
        text: message.body,
      },
      args.reason,
      args.note,
    );
  },
});

/** People to write to: who the caller travels with, then who they follow. */
export const suggestions = query({
  args: {},
  returns: v.array(person),
  handler: async (ctx) => {
    const userId = await currentUserId(ctx);
    if (userId === null) return [];
    const ids = new Set<Id<"users">>();
    for (const { tripId } of await ctx.db
      .query("tripMembers")
      .withIndex("by_user", (q) => q.eq("userId", userId))
      .order("desc")
      .take(30)) {
      for (const member of await tripMemberRows(ctx, tripId)) ids.add(member.userId);
    }
    for (const follow of await ctx.db
      .query("follows")
      .withIndex("by_follower_followee", (q) => q.eq("followerId", userId))
      .take(100)) {
      ids.add(follow.followeeId);
    }
    ids.delete(userId);
    const blocked = await blockedPeople(ctx, userId);
    const people = [];
    for (const id of ids) {
      if (people.length >= 50) break;
      const profile = blocked.has(id) ? null : await profileOf(ctx, id);
      if (profile) people.push(await toPerson(ctx, profile));
    }
    return people;
  },
});
