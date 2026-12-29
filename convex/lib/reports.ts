import type { Doc, Id } from "../_generated/dataModel";
import type { MutationCtx, QueryCtx } from "../_generated/server";
import { consumeRateLimit } from "./rateLimit";
import { cleanMultilineText, isValidMultilineText } from "./text";

const REPORT_REASONS = ["harassment", "hate", "private_info", "sexual", "spam", "other"] as const;

/** This many people reporting the same thing hides it until a moderator decides. */
export const REPORTS_TO_HIDE = 3;

export type ReportTarget = {
  targetType: Doc<"reports">["targetType"];
  targetId: string;
  tripId?: Id<"trips">;
  authorId: Id<"users">;
  /** What was reported, kept even after it's deleted. */
  text: string;
};

export async function hasReported(
  ctx: QueryCtx | MutationCtx,
  userId: Id<"users"> | null,
  targetType: ReportTarget["targetType"],
  targetId: string,
): Promise<boolean> {
  if (userId === null) return false;
  const report = await ctx.db
    .query("reports")
    .withIndex("by_reporter_target", (q) =>
      q.eq("reporterId", userId).eq("targetType", targetType).eq("targetId", targetId),
    )
    .first();
  return report !== null;
}

/**
 * File a report. The caller has already checked that the reporter can see
 * the target and didn't write it. One report per person per target.
 */
export async function fileReport(
  ctx: MutationCtx,
  reporterId: Id<"users">,
  target: ReportTarget,
  rawReason: string,
  rawNote: string | null | undefined,
): Promise<"ok" | "invalid_reason" | "invalid_note" | "already_reported" | "rate_limited"> {
  const reason = REPORT_REASONS.find((r) => r === rawReason);
  if (reason === undefined) return "invalid_reason";
  const note = cleanMultilineText(rawNote) || null;
  if (note !== null && !isValidMultilineText(note, 500)) return "invalid_note";
  if (await hasReported(ctx, reporterId, target.targetType, target.targetId)) {
    return "already_reported";
  }
  if ((await consumeRateLimit(ctx, reporterId, "report")) > 0) return "rate_limited";
  await ctx.db.insert("reports", {
    reporterId,
    targetType: target.targetType,
    targetId: target.targetId,
    tripId: target.tripId,
    targetAuthorId: target.authorId,
    reportedText: target.text,
    reason,
    note: note ?? undefined,
    status: "open",
  });
  return "ok";
}

export async function openReportsOn(
  ctx: QueryCtx | MutationCtx,
  targetType: ReportTarget["targetType"],
  targetId: string,
): Promise<Doc<"reports">[]> {
  return await ctx.db
    .query("reports")
    .withIndex("by_target_status", (q) =>
      q.eq("targetType", targetType).eq("targetId", targetId).eq("status", "open"),
    )
    .take(1000);
}

/** Hidden while enough reports are open, and back once they're dismissed. */
export async function refreshHidden(ctx: MutationCtx, postId: Id<"tripPosts">) {
  const post = await ctx.db.get(postId);
  if (post === null) return;
  const hidden = (await openReportsOn(ctx, "trip_post", postId)).length >= REPORTS_TO_HIDE;
  if (hidden !== (post.hiddenAt !== undefined)) {
    await ctx.db.patch(postId, { hiddenAt: hidden ? Date.now() : undefined });
  }
}
