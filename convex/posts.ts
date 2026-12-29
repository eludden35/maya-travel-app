import { v } from "convex/values";

import type { Doc } from "./_generated/dataModel";
import { mutation, query } from "./_generated/server";
import { callerIsModerator, currentUserId, profileOf } from "./lib/auth";
import { consumeRateLimit } from "./lib/rateLimit";
import { cleanMultilineText, isValidMultilineText } from "./lib/text";
import { isTripMember, iso, normalizeId } from "./lib/trips";
import { reportReason, reportStatus } from "./schema";

/**
 * In-trip posts and their reports. Posts are members-only. A taken-down
 * post stays visible to its author only. Moderators decide reports.
 */

const REPORT_REASONS = ["harassment", "hate", "private_info", "sexual", "spam", "other"] as const;

export const tripPosts = query({
  args: {
    tripId: v.string(),
    before: v.optional(v.union(v.string(), v.null())),
    limit: v.optional(v.number()),
  },
  returns: v.array(
    v.object({
      id: v.string(),
      author_id: v.string(),
      author_handle: v.string(),
      author_display_name: v.string(),
      body: v.string(),
      created_at: v.string(),
      is_own: v.boolean(),
      taken_down: v.boolean(),
      reported_by_me: v.boolean(),
    }),
  ),
  handler: async (ctx, args) => {
    const userId = await currentUserId(ctx);
    const tripId = normalizeId(ctx, "trips", args.tripId);
    if (tripId === null || !(await isTripMember(ctx, tripId, userId))) return [];
    const limit = Math.min(Math.max(Math.trunc(args.limit ?? 50), 1), 100);

    let cursor: Doc<"tripPosts"> | null = null;
    if (args.before) {
      const beforeId = normalizeId(ctx, "tripPosts", args.before);
      cursor = beforeId ? await ctx.db.get(beforeId) : null;
      if (cursor === null || cursor.tripId !== tripId) return [];
    }
    const since = cursor;
    const posts = ctx.db
      .query("tripPosts")
      .withIndex("by_trip", (q) =>
        since === null
          ? q.eq("tripId", tripId)
          : q.eq("tripId", tripId).lt("_creationTime", since._creationTime),
      )
      .order("desc");

    const rows = [];
    for await (const post of posts) {
      if (rows.length >= limit) break;
      if (post.takenDownAt !== undefined && post.authorId !== userId) continue;
      const author = await profileOf(ctx, post.authorId);
      if (author === null) continue;
      const reported =
        userId === null
          ? null
          : await ctx.db
              .query("reports")
              .withIndex("by_reporter_target", (q) =>
                q.eq("reporterId", userId).eq("targetType", "trip_post").eq("targetId", post._id),
              )
              .first();
      rows.push({
        id: post._id as string,
        author_id: post.authorId as string,
        author_handle: author.handle,
        author_display_name: author.displayName,
        body: post.body,
        created_at: iso(post._creationTime),
        is_own: post.authorId === userId,
        taken_down: post.takenDownAt !== undefined,
        reported_by_me: reported !== null,
      });
    }
    return rows;
  },
});

export const create = mutation({
  args: { tripId: v.string(), body: v.string() },
  returns: v.object({ status: v.string(), postId: v.union(v.string(), v.null()) }),
  handler: async (ctx, args) => {
    const fail = (status: string) => ({ status, postId: null });
    const userId = await currentUserId(ctx);
    if (userId === null) return fail("unauthorized");
    const tripId = normalizeId(ctx, "trips", args.tripId);
    if (tripId === null || !(await isTripMember(ctx, tripId, userId))) return fail("not_found");
    const body = cleanMultilineText(args.body);
    if (!isValidMultilineText(body, 2000)) return fail("invalid_body");
    if ((await consumeRateLimit(ctx, userId, "post")) > 0) return fail("rate_limited");
    if ((await consumeRateLimit(ctx, userId, "post_daily")) > 0) return fail("rate_limited");
    const postId = await ctx.db.insert("tripPosts", { tripId, authorId: userId, body });
    return { status: "ok", postId };
  },
});

/** Only the author deletes a post. Reports on it keep the reported text. */
export const remove = mutation({
  args: { postId: v.string() },
  returns: v.string(),
  handler: async (ctx, args) => {
    const userId = await currentUserId(ctx);
    if (userId === null) return "unauthorized";
    const postId = normalizeId(ctx, "tripPosts", args.postId);
    const post = postId ? await ctx.db.get(postId) : null;
    if (post === null) return "not_found";
    if (post.authorId === userId) {
      await ctx.db.delete(post._id);
      return "ok";
    }
    if ((await isTripMember(ctx, post.tripId, userId)) && post.takenDownAt === undefined) {
      return "forbidden";
    }
    return "not_found";
  },
});

export const report = mutation({
  args: { postId: v.string(), reason: v.string(), note: v.optional(v.union(v.string(), v.null())) },
  returns: v.string(),
  handler: async (ctx, args) => {
    const userId = await currentUserId(ctx);
    if (userId === null) return "unauthorized";
    const postId = normalizeId(ctx, "tripPosts", args.postId);
    const post = postId ? await ctx.db.get(postId) : null;
    if (post === null) return "not_found";
    if (post.authorId === userId) return "own_post";
    if (!(await isTripMember(ctx, post.tripId, userId)) || post.takenDownAt !== undefined) {
      return "not_found";
    }
    const reason = REPORT_REASONS.find((r) => r === args.reason);
    if (reason === undefined) return "invalid_reason";
    const note = cleanMultilineText(args.note) || null;
    if (note !== null && !isValidMultilineText(note, 500)) return "invalid_note";
    const existing = await ctx.db
      .query("reports")
      .withIndex("by_reporter_target", (q) =>
        q.eq("reporterId", userId).eq("targetType", "trip_post").eq("targetId", post._id),
      )
      .first();
    if (existing !== null) return "already_reported";
    if ((await consumeRateLimit(ctx, userId, "report")) > 0) return "rate_limited";
    await ctx.db.insert("reports", {
      reporterId: userId,
      targetType: "trip_post",
      targetId: post._id,
      tripId: post.tripId,
      targetAuthorId: post.authorId,
      reportedText: post.body,
      reason,
      note: note ?? undefined,
      status: "open",
    });
    return "ok";
  },
});

const reportRow = v.object({
  id: v.string(),
  created_at: v.string(),
  reason: reportReason,
  note: v.union(v.string(), v.null()),
  status: reportStatus,
  target_type: v.literal("trip_post"),
  target_id: v.string(),
  target_state: v.union(v.literal("deleted"), v.literal("taken_down"), v.literal("up")),
  reported_text: v.string(),
  trip_id: v.union(v.string(), v.null()),
  trip_name: v.union(v.string(), v.null()),
  author_handle: v.union(v.string(), v.null()),
  author_display_name: v.union(v.string(), v.null()),
  reporter_handle: v.union(v.string(), v.null()),
  reporter_display_name: v.union(v.string(), v.null()),
  decided_at: v.union(v.string(), v.null()),
  decided_by_handle: v.union(v.string(), v.null()),
  decision_note: v.union(v.string(), v.null()),
});

/** The moderation queue: open reports oldest first, or decided ones newest first. */
export const listReports = query({
  args: { open: v.boolean(), limit: v.optional(v.number()) },
  returns: v.array(reportRow),
  handler: async (ctx, args) => {
    if (!(await callerIsModerator(ctx))) return [];
    const limit = Math.min(Math.max(Math.trunc(args.limit ?? 50), 1), 200);
    const reports = args.open
      ? await ctx.db
          .query("reports")
          .withIndex("by_status", (q) => q.eq("status", "open"))
          .order("asc")
          .take(limit)
      : await ctx.db
          .query("reports")
          .withIndex("by_decided_at", (q) => q.gt("decidedAt", 0))
          .order("desc")
          .take(limit);

    return await Promise.all(
      reports.map(async (r) => {
        const postId = normalizeId(ctx, "tripPosts", r.targetId);
        const [post, trip, author, reporter, decider] = await Promise.all([
          postId ? ctx.db.get(postId) : null,
          r.tripId ? ctx.db.get(r.tripId) : null,
          r.targetAuthorId ? profileOf(ctx, r.targetAuthorId) : null,
          r.reporterId ? profileOf(ctx, r.reporterId) : null,
          r.decidedBy ? profileOf(ctx, r.decidedBy) : null,
        ]);
        return {
          id: r._id as string,
          created_at: iso(r._creationTime),
          reason: r.reason,
          note: r.note ?? null,
          status: r.status,
          target_type: r.targetType,
          target_id: r.targetId,
          target_state:
            post === null
              ? ("deleted" as const)
              : post.takenDownAt !== undefined
                ? ("taken_down" as const)
                : ("up" as const),
          reported_text: r.reportedText,
          trip_id: (r.tripId as string | undefined) ?? null,
          trip_name: trip?.name ?? null,
          author_handle: author?.handle ?? null,
          author_display_name: author?.displayName ?? null,
          reporter_handle: reporter?.handle ?? null,
          reporter_display_name: reporter?.displayName ?? null,
          decided_at: r.decidedAt === undefined ? null : iso(r.decidedAt),
          decided_by_handle: decider?.handle ?? null,
          decision_note: r.decisionNote ?? null,
        };
      }),
    );
  },
});

/** Open reports waiting for a moderator. Zero for everyone else. */
export const countOpenReports = query({
  args: {},
  returns: v.number(),
  handler: async (ctx) => {
    if (!(await callerIsModerator(ctx))) return 0;
    const open = await ctx.db
      .query("reports")
      .withIndex("by_status", (q) => q.eq("status", "open"))
      .take(1000);
    return open.length;
  },
});

/**
 * Dismiss a report, or resolve it: take the post down and close every open
 * report on it. Moderators only; to anyone else reports don't exist.
 */
export const decideReport = mutation({
  args: { reportId: v.string(), decision: v.string(), note: v.optional(v.union(v.string(), v.null())) },
  returns: v.string(),
  handler: async (ctx, args) => {
    const userId = await currentUserId(ctx);
    if (userId === null) return "unauthorized";
    if (!(await callerIsModerator(ctx))) return "not_found";
    if (args.decision !== "resolve" && args.decision !== "dismiss") return "invalid_decision";
    const note = cleanMultilineText(args.note) || null;
    if (note !== null && !isValidMultilineText(note, 1000)) return "invalid_note";
    const reportId = normalizeId(ctx, "reports", args.reportId);
    const target = reportId ? await ctx.db.get(reportId) : null;
    if (target === null) return "not_found";
    if (target.status !== "open") return "already_decided";

    const now = Date.now();
    const decided = { decidedBy: userId, decidedAt: now, decisionNote: note ?? undefined };
    if (args.decision === "dismiss") {
      await ctx.db.patch(target._id, { status: "dismissed", ...decided });
      return "ok";
    }
    const postId = normalizeId(ctx, "tripPosts", target.targetId);
    const post = postId ? await ctx.db.get(postId) : null;
    if (post !== null && post.takenDownAt === undefined) {
      await ctx.db.patch(post._id, { takenDownAt: now, takenDownBy: userId });
    }
    for (const open of await ctx.db
      .query("reports")
      .withIndex("by_target_status", (q) =>
        q.eq("targetType", target.targetType).eq("targetId", target.targetId).eq("status", "open"),
      )
      .take(1000)) {
      await ctx.db.patch(open._id, { status: "resolved", ...decided });
    }
    return "ok";
  },
});
