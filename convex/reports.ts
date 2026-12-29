import { v } from "convex/values";

import type { Doc, Id } from "./_generated/dataModel";
import { mutation, query, type MutationCtx, type QueryCtx } from "./_generated/server";
import { callerIsModerator, currentUserId, profileOf } from "./lib/auth";
import { dropImage, imageUrl } from "./lib/media";
import { notify } from "./lib/notify";
import { photoRows } from "./lib/posts";
import { countComment, openReportsOn, refreshHidden } from "./lib/reports";
import { cleanMultilineText, isValidMultilineText } from "./lib/text";
import { iso, normalizeId } from "./lib/trips";
import { reportReason, reportStatus, reportTarget } from "./schema";

/**
 * The moderation queue. Reports are filed next to what they're about
 * (`posts.report`, `profiles.report`, `trips.report`); moderators read and
 * decide them here. To anyone else reports don't exist.
 */

const reportRow = v.object({
  id: v.string(),
  created_at: v.string(),
  reason: reportReason,
  note: v.union(v.string(), v.null()),
  status: reportStatus,
  target_type: reportTarget,
  target_id: v.string(),
  target_state: v.union(
    v.literal("deleted"),
    v.literal("taken_down"),
    v.literal("hidden"),
    v.literal("up"),
  ),
  reported_text: v.string(),
  photos: v.array(v.object({ url: v.string(), alt: v.string() })),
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

type TargetView = {
  state: "deleted" | "taken_down" | "hidden" | "up";
  photos: { url: string; alt: string }[];
};
const GONE: TargetView = { state: "deleted", photos: [] };

/** What a report points at, as it is now. */
async function targetView(ctx: QueryCtx, report: Doc<"reports">): Promise<TargetView> {
  switch (report.targetType) {
    case "trip_post": {
      const id = normalizeId(ctx, "tripPosts", report.targetId);
      const post = id ? await ctx.db.get(id) : null;
      if (post === null) return GONE;
      const photos = (await photoRows(ctx, post)).map(({ url, alt }) => ({ url, alt }));
      const state =
        post.takenDownAt !== undefined ? "taken_down" : post.hiddenAt !== undefined ? "hidden" : "up";
      return { state, photos };
    }
    case "comment": {
      const id = normalizeId(ctx, "comments", report.targetId);
      const comment = id ? await ctx.db.get(id) : null;
      if (comment === null) return GONE;
      const state =
        comment.takenDownAt !== undefined ? "taken_down" : comment.hiddenAt !== undefined ? "hidden" : "up";
      return { state, photos: [] };
    }
    case "message": {
      const id = normalizeId(ctx, "messages", report.targetId);
      const message = id ? await ctx.db.get(id) : null;
      if (message === null) return GONE;
      return { state: message.takenDownAt !== undefined ? "taken_down" : "up", photos: [] };
    }
    case "profile": {
      const id = normalizeId(ctx, "users", report.targetId);
      const profile = id ? await profileOf(ctx, id) : null;
      if (profile === null) return GONE;
      const url = await imageUrl(ctx, profile.avatarImageId);
      return { state: "up", photos: url ? [{ url, alt: "Profile photo" }] : [] };
    }
    case "trip": {
      const id = normalizeId(ctx, "trips", report.targetId);
      const trip = id ? await ctx.db.get(id) : null;
      if (trip === null) return GONE;
      const url = await imageUrl(ctx, trip.coverImageId);
      return {
        state: trip.visibility === "private" ? "taken_down" : "up",
        photos: url ? [{ url, alt: "Trip cover" }] : [],
      };
    }
  }
}

/** Open reports oldest first, or decided ones newest first. */
export const list = query({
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
        const person = (id: Id<"users"> | undefined) => (id ? profileOf(ctx, id) : null);
        const [target, trip, author, reporter, decider] = await Promise.all([
          targetView(ctx, r),
          r.tripId ? ctx.db.get(r.tripId) : null,
          person(r.targetAuthorId),
          person(r.reporterId),
          person(r.decidedBy),
        ]);
        return {
          id: r._id as string,
          created_at: iso(r._creationTime),
          reason: r.reason,
          note: r.note ?? null,
          status: r.status,
          target_type: r.targetType,
          target_id: r.targetId,
          target_state: target.state,
          reported_text: r.reportedText,
          photos: target.photos,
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
export const countOpen = query({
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
 * Dismiss a report, or resolve it: take its target down and close every
 * open report on it. Dismissing enough of them brings back a post that three
 * reports had hidden.
 */
export const decide = mutation({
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

    const decided = { decidedBy: userId, decidedAt: Date.now(), decisionNote: note ?? undefined };
    if (args.decision === "dismiss") {
      await ctx.db.patch(target._id, { status: "dismissed", ...decided });
    } else {
      await takeDown(ctx, target, userId);
      for (const open of await openReportsOn(ctx, target.targetType, target.targetId)) {
        await ctx.db.patch(open._id, { status: "resolved", ...decided });
      }
    }
    if (target.targetType === "trip_post" || target.targetType === "comment") {
      await refreshHidden(ctx, target.targetType, target.targetId);
    }
    return "ok";
  },
});

/**
 * A post, comment or message disappears for everyone but its author. A profile loses its photo
 * and bio. A trip goes private, for its members only, and loses its cover.
 */
async function takeDown(ctx: MutationCtx, report: Doc<"reports">, moderatorId: Id<"users">) {
  const now = Date.now();
  switch (report.targetType) {
    case "trip_post": {
      const id = normalizeId(ctx, "tripPosts", report.targetId);
      const post = id ? await ctx.db.get(id) : null;
      if (post !== null && post.takenDownAt === undefined) {
        await ctx.db.patch(post._id, { takenDownAt: now, takenDownBy: moderatorId });
        await notify(ctx, { userId: post.authorId, kind: "taken_down", postId: post._id });
      }
      return;
    }
    case "comment": {
      const id = normalizeId(ctx, "comments", report.targetId);
      const comment = id ? await ctx.db.get(id) : null;
      if (comment === null || comment.takenDownAt !== undefined) return;
      await ctx.db.patch(comment._id, { takenDownAt: now, takenDownBy: moderatorId });
      await notify(ctx, { userId: comment.authorId, kind: "taken_down", postId: comment.postId });
      if (comment.hiddenAt === undefined) await countComment(ctx, comment.postId, -1);
      return;
    }
    case "message": {
      const id = normalizeId(ctx, "messages", report.targetId);
      const message = id ? await ctx.db.get(id) : null;
      if (message !== null && message.takenDownAt === undefined) {
        await ctx.db.patch(message._id, { takenDownAt: now, takenDownBy: moderatorId });
      }
      return;
    }
    case "profile": {
      const id = normalizeId(ctx, "users", report.targetId);
      const profile = id ? await profileOf(ctx, id) : null;
      if (profile === null) return;
      await dropImage(ctx, profile.avatarImageId);
      await ctx.db.patch(profile._id, { avatarImageId: undefined, bio: undefined, updatedAt: now });
      return;
    }
    case "trip": {
      const id = normalizeId(ctx, "trips", report.targetId);
      const trip = id ? await ctx.db.get(id) : null;
      if (trip === null) return;
      await dropImage(ctx, trip.coverImageId);
      await ctx.db.patch(trip._id, { coverImageId: undefined, visibility: "private", updatedAt: now });
      return;
    }
  }
}
