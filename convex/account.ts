import { v } from "convex/values";

import { components, internal } from "./_generated/api";
import type { Doc, Id } from "./_generated/dataModel";
import { internalMutation, mutation, query, type MutationCtx, type QueryCtx } from "./_generated/server";
import { currentUserId, profileOf } from "./lib/auth";
import { dropImage, imageUrl } from "./lib/media";
import { deletePost } from "./lib/posts";
import { countComment } from "./lib/reports";
import { iso, tripMemberRows, tripNets } from "./lib/trips";
import { deleteTrip } from "./trips";

/**
 * Leaving Jettison: take your data, then delete the account.
 *
 * Deleting needs every trip settled first, so nobody loses track of money
 * they're owed. Expenses and payments stay on the trips they belong to, for
 * the others' balances, under "Someone who left". Everything else the person
 * made goes.
 */

async function memberships(ctx: QueryCtx | MutationCtx, userId: Id<"users">) {
  return await ctx.db
    .query("tripMembers")
    .withIndex("by_user", (q) => q.eq("userId", userId))
    .take(1000);
}

/** Trips where the person still owes or is owed. */
async function unsettled(ctx: QueryCtx | MutationCtx, userId: Id<"users">): Promise<Doc<"trips">[]> {
  const trips = [];
  for (const { tripId } of await memberships(ctx, userId)) {
    if (((await tripNets(ctx, tripId)).get(userId) ?? 0) === 0) continue;
    const trip = await ctx.db.get(tripId);
    if (trip) trips.push(trip);
  }
  return trips;
}

/** What deleting would mean: what blocks it, and which trips change hands. */
export const deletionPreview = query({
  args: {},
  returns: v.union(
    v.null(),
    v.object({
      unsettled: v.array(v.object({ id: v.string(), name: v.string() })),
      handed_over: v.array(
        v.object({ id: v.string(), name: v.string(), to: v.union(v.string(), v.null()) }),
      ),
    }),
  ),
  handler: async (ctx) => {
    const userId = await currentUserId(ctx);
    if (userId === null || (await profileOf(ctx, userId)) === null) return null;
    const handedOver = [];
    for (const trip of await organized(ctx, userId)) {
      const heir = await heirOf(ctx, trip);
      if (heir) {
        const profile = await profileOf(ctx, heir.userId);
        handedOver.push({ id: trip._id as string, name: trip.name, to: profile?.displayName ?? null });
      }
    }
    return {
      unsettled: (await unsettled(ctx, userId)).map((trip) => ({ id: trip._id as string, name: trip.name })),
      handed_over: handedOver,
    };
  },
});

async function organized(ctx: QueryCtx | MutationCtx, userId: Id<"users">) {
  return await ctx.db
    .query("trips")
    .withIndex("by_organizer", (q) => q.eq("organizerId", userId))
    .take(1000);
}

/** Who organizes a trip next: whoever has been on it longest. */
async function heirOf(ctx: QueryCtx | MutationCtx, trip: Doc<"trips">) {
  const others = (await tripMemberRows(ctx, trip._id)).filter((m) => m.userId !== trip.organizerId);
  return others.sort((a, b) => a.joinedAt - b.joinedAt)[0] ?? null;
}

/**
 * Delete the caller's account. `confirm` is their handle, typed. The profile
 * and sessions go now, which hides everything they made at once; `purge`
 * then deletes it in batches.
 */
export const deleteMine = mutation({
  args: { confirm: v.string() },
  returns: v.string(),
  handler: async (ctx, { confirm }) => {
    const userId = await currentUserId(ctx);
    const profile = userId ? await profileOf(ctx, userId) : null;
    if (userId === null || profile === null) return "unauthorized";
    if (confirm.trim().replace(/^@/, "").toLowerCase() !== profile.handle) return "wrong_handle";
    if ((await unsettled(ctx, userId)).length > 0) return "unsettled_balance";

    for (const trip of await organized(ctx, userId)) {
      const heir = await heirOf(ctx, trip);
      if (heir === null) {
        await deleteTrip(ctx, trip);
        continue;
      }
      await ctx.db.patch(trip._id, { organizerId: heir.userId, updatedAt: Date.now() });
      await ctx.db.patch(heir._id, { role: "organizer" });
      // The old invite links were theirs to give out.
      for (const invite of await ctx.db
        .query("tripInvites")
        .withIndex("by_trip", (q) => q.eq("tripId", trip._id))
        .take(500)) {
        if (invite.revokedAt === undefined) await ctx.db.patch(invite._id, { revokedAt: Date.now() });
      }
    }
    for (const membership of await memberships(ctx, userId)) await ctx.db.delete(membership._id);
    await dropImage(ctx, profile.avatarImageId);
    await ctx.db.delete(profile._id);

    // Signed out everywhere, and the address starts fresh if it comes back.
    const sessions = await ctx.runQuery(components.auth.public.listSessions, { userId });
    if (sessions.length > 0) {
      await ctx.runMutation(components.auth.public.revokeSessions, {
        sessionIds: sessions.map((session) => session.sessionId),
      });
    }
    await ctx.runMutation(components.emailCode.challenges.forgetOwner, { userId });
    await ctx.db.delete(userId);
    await ctx.scheduler.runAfter(0, internal.account.purge, { userId });
    return "ok";
  },
});

const BATCH = 100;

/** Delete what's left of a deleted account, a batch at a time, until it's gone. */
export const purge = internalMutation({
  args: { userId: v.id("users") },
  returns: v.null(),
  handler: async (ctx, { userId }) => {
    let left = BATCH;
    const each = async <T>(rows: Promise<T[]>, remove: (row: T) => Promise<void>) => {
      for (const row of await rows) {
        await remove(row);
        left--;
      }
    };
    const { db } = ctx;
    const drop = async (row: { _id: Parameters<typeof db.delete>[0] }) => await db.delete(row._id);

    await each(
      db.query("tripPosts").withIndex("by_author", (q) => q.eq("authorId", userId)).take(Math.min(left, 10)),
      (post) => deletePost(ctx, post),
    );
    if (left > 0) {
      await each(
        db.query("comments").withIndex("by_author", (q) => q.eq("authorId", userId)).take(left),
        async (comment) => {
          await db.delete(comment._id);
          if (comment.takenDownAt === undefined && comment.hiddenAt === undefined) {
            await countComment(ctx, comment.postId, -1);
          }
        },
      );
    }
    for (const kind of ["join", "save", "wow"] as const) {
      if (left <= 0) break;
      await each(
        db.query("reactions").withIndex("by_user_kind", (q) => q.eq("userId", userId).eq("kind", kind)).take(left),
        async (reaction) => {
          await db.delete(reaction._id);
          const post = await db.get(reaction.postId);
          if (post?.reactions) {
            await db.patch(post._id, {
              reactions: { ...post.reactions, [kind]: Math.max(0, post.reactions[kind] - 1) },
            });
          }
        },
      );
    }
    if (left > 0) {
      // Both sides of each conversation: it was half theirs, and there's no
      // one to open it with anymore.
      await each(
        db.query("conversationMembers").withIndex("by_user_latest", (q) => q.eq("userId", userId)).take(1),
        async ({ conversationId }) => {
          const messages = await db
            .query("messages")
            .withIndex("by_conversation", (q) => q.eq("conversationId", conversationId))
            .take(500);
          for (const message of messages) await db.delete(message._id);
          left = 0;
          if (messages.length === 500) return;
          for (const side of await db
            .query("conversationMembers")
            .withIndex("by_conversation_user", (q) => q.eq("conversationId", conversationId))
            .take(2)) {
            await db.delete(side._id);
          }
          await db.delete(conversationId);
        },
      );
    }
    if (left > 0) await each(db.query("follows").withIndex("by_follower_followee", (q) => q.eq("followerId", userId)).take(left), drop);
    if (left > 0) await each(db.query("follows").withIndex("by_followee", (q) => q.eq("followeeId", userId)).take(left), drop);
    if (left > 0) await each(db.query("blocks").withIndex("by_blocker_blocked", (q) => q.eq("blockerId", userId)).take(left), drop);
    if (left > 0) await each(db.query("blocks").withIndex("by_blocked", (q) => q.eq("blockedId", userId)).take(left), drop);
    if (left > 0) await each(db.query("mutes").withIndex("by_muter_muted", (q) => q.eq("muterId", userId)).take(left), drop);
    if (left > 0) await each(db.query("mutes").withIndex("by_muted", (q) => q.eq("mutedId", userId)).take(left), drop);
    if (left > 0) await each(db.query("notifications").withIndex("by_user", (q) => q.eq("userId", userId)).take(left), drop);
    if (left > 0) await each(db.query("joinRequests").withIndex("by_user", (q) => q.eq("userId", userId)).take(left), drop);
    if (left > 0) await each(db.query("tosAcceptances").withIndex("by_user_version", (q) => q.eq("userId", userId)).take(left), drop);
    if (left > 0) await each(db.query("rateLimitCounters").withIndex("by_user_surface_window", (q) => q.eq("userId", userId)).take(left), drop);
    if (left > 0) {
      await each(db.query("images").withIndex("by_uploader", (q) => q.eq("uploaderId", userId)).take(left), async (image) => {
        // A cover they added stays with a trip that has someone else now.
        const cover = image.use === "cover" && image.attached;
        if (cover) await db.patch(image._id, { uploaderId: undefined });
        else await dropImage(ctx, image._id);
      });
    }
    // Their say on the trips' plans goes; options they added stay for the group, unnamed.
    if (left > 0) await each(db.query("planAnswers").withIndex("by_user", (q) => q.eq("userId", userId)).take(left), drop);
    if (left > 0) await each(db.query("planOptOuts").withIndex("by_user", (q) => q.eq("userId", userId)).take(left), drop);
    if (left > 0) await each(db.query("flights").withIndex("by_user", (q) => q.eq("userId", userId)).take(left), drop);
    if (left > 0) {
      await each(db.query("linkPreviews").withIndex("by_user", (q) => q.eq("userId", userId)).take(left), async (row) => {
        if (row.storageId) await ctx.storage.delete(row.storageId);
        await db.delete(row._id);
      });
    }
    if (left > 0) {
      await each(
        db.query("planOptions").withIndex("by_added", (q) => q.eq("addedBy", userId)).take(left),
        async (option) => await db.patch(option._id, { addedBy: undefined }),
      );
    }
    // Reports they filed or were the subject of outlive the account, unnamed.
    if (left > 0) {
      await each(
        db.query("reports").withIndex("by_reporter_target", (q) => q.eq("reporterId", userId)).take(left),
        async (report) => await db.patch(report._id, { reporterId: undefined }),
      );
    }
    if (left > 0) {
      await each(
        db.query("reports").withIndex("by_author", (q) => q.eq("targetAuthorId", userId)).take(left),
        async (report) => await db.patch(report._id, { targetAuthorId: undefined }),
      );
    }
    if (left < BATCH) await ctx.scheduler.runAfter(0, internal.account.purge, { userId });
    return null;
  },
});

const EXPORT_CAP = 2000;

/**
 * Everything the caller has put into Jettison, as plain JSON: at most 2,000
 * of each kind. Other people appear by handle, and only where the caller
 * already sees them.
 */
export const exportMine = query({
  args: {},
  returns: v.union(v.null(), v.any()),
  handler: async (ctx) => {
    const userId = await currentUserId(ctx);
    const profile = userId ? await profileOf(ctx, userId) : null;
    if (userId === null || profile === null) return null;
    const handles = new Map<Id<"users">, string>();
    const handleOf = async (id: Id<"users">) => {
      if (!handles.has(id)) handles.set(id, (await profileOf(ctx, id))?.handle ?? "someone who left");
      return handles.get(id)!;
    };
    const { db } = ctx;

    const trips = [];
    for (const { tripId, role, joinedAt } of await memberships(ctx, userId)) {
      const trip = await db.get(tripId);
      if (trip === null) continue;
      const expenses = [];
      for (const expense of await db
        .query("expenses")
        .withIndex("by_trip", (q) => q.eq("tripId", tripId))
        .take(EXPORT_CAP / 4)) {
        if (expense.deletedAt !== undefined) continue;
        const shares = await db
          .query("expenseShares")
          .withIndex("by_expense", (q) => q.eq("expenseId", expense._id))
          .take(100);
        const mine = shares.find((share) => share.memberId === userId);
        if (expense.payerId !== userId && !mine) continue;
        expenses.push({
          description: expense.description,
          amount_minor_units: expense.amount,
          paid_by: await handleOf(expense.payerId),
          your_share_minor_units: mine?.amount ?? 0,
          added_at: iso(expense._creationTime),
        });
      }
      const payments = [];
      for (const s of await db
        .query("settlements")
        .withIndex("by_trip", (q) => q.eq("tripId", tripId))
        .take(EXPORT_CAP / 4)) {
        if (s.fromId !== userId && s.toId !== userId) continue;
        payments.push({
          from: await handleOf(s.fromId),
          to: await handleOf(s.toId),
          amount_minor_units: s.amount,
          voids_another: s.reversesId !== undefined,
          recorded_at: iso(s._creationTime),
        });
      }
      trips.push({
        name: trip.name,
        description: trip.description ?? null,
        destination: trip.destination ?? null,
        start_date: trip.startDate ?? null,
        end_date: trip.endDate ?? null,
        currency: trip.currency,
        your_role: role,
        joined_at: iso(joinedAt),
        expenses,
        payments,
      });
    }

    const posts = [];
    for (const post of await db
      .query("tripPosts")
      .withIndex("by_author", (q) => q.eq("authorId", userId))
      .take(EXPORT_CAP / 2)) {
      posts.push({
        trip: (await db.get(post.tripId))?.name ?? null,
        text: post.body,
        audience: post.audience ?? "trip",
        photos: await Promise.all(
          (post.photos ?? []).map(async ({ imageId, alt }) => ({ url: await imageUrl(ctx, imageId), alt })),
        ),
        posted_at: iso(post._creationTime),
      });
    }
    const comments = await db
      .query("comments")
      .withIndex("by_author", (q) => q.eq("authorId", userId))
      .take(EXPORT_CAP);
    const following = await db
      .query("follows")
      .withIndex("by_follower_followee", (q) => q.eq("followerId", userId))
      .take(EXPORT_CAP);

    const conversations = [];
    for (const side of await db
      .query("conversationMembers")
      .withIndex("by_user_latest", (q) => q.eq("userId", userId))
      .order("desc")
      .take(50)) {
      const messages = await db
        .query("messages")
        .withIndex("by_conversation", (q) => q.eq("conversationId", side.conversationId))
        .order("desc")
        .take(200);
      conversations.push({
        with: await handleOf(side.otherId),
        messages: messages
          .filter((m) => m.takenDownAt === undefined || m.senderId === userId)
          .reverse()
          .map((m) => ({ from: m.senderId === userId ? "you" : "them", text: m.body, sent_at: iso(m._creationTime) })),
      });
    }

    return {
      account: {
        email: (await db.get(userId))?.email ?? null,
        handle: profile.handle,
        display_name: profile.displayName,
        bio: profile.bio ?? null,
        photo: await imageUrl(ctx, profile.avatarImageId),
        joined_at: iso(profile._creationTime),
      },
      trips,
      posts,
      comments: comments.map((c) => ({ text: c.body, commented_at: iso(c._creationTime) })),
      following: await Promise.all(following.map((f) => handleOf(f.followeeId))),
      conversations,
    };
  },
});
