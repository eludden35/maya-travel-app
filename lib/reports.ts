import "server-only";

import { api } from "@/convex/_generated/api";
import { readQuery, runMutation } from "@/lib/convex/server";
import type { ReportDecision } from "@/lib/post-fields";
import { statusResult, type Failure } from "@/lib/rpc-result";

/**
 * Server-only helpers for reports (Bead tripplanner-2o5.6): filing one, and
 * the moderators' page that decides them.
 *
 * Moderators are checked in convex/reports.ts, not here; anyone else gets no
 * rows and `not_found`. The page also checks the viewer's own
 * `is_moderator` before it renders.
 *
 * A moderator who isn't in a trip reads only what was reported from it,
 * never its other posts, and never an amount (test plan S6-N4).
 */

export type ReportTarget = "trip_post" | "comment" | "message" | "profile" | "trip";

export type FileReportResult =
  | { ok: true }
  | {
      ok: false;
      error:
        | "not_found"
        | "own_post"
        | "already_reported"
        | "invalid_reason"
        | "invalid_note"
        | "rate_limited"
        | "unauthorized"
        | "unknown";
    };

/**
 * Report something to the moderators. Whoever made it isn't told, and only
 * the reporter and moderators can know about the report.
 */
export async function fileReport(
  target: ReportTarget,
  id: string,
  reason: string,
  note: string | null,
): Promise<FileReportResult> {
  const status = await sendReport(target, id, { reason, note });
  return statusResult("fileReport", status, FILE_REPORT_ERRORS);
}

function sendReport(target: ReportTarget, id: string, report: { reason: string; note: string | null }) {
  switch (target) {
    case "trip_post":
      return runMutation(api.posts.report, { postId: id, ...report }, "fileReport");
    case "comment":
      return runMutation(api.comments.report, { commentId: id, ...report }, "fileReport");
    case "message":
      return runMutation(api.messages.report, { messageId: id, ...report }, "fileReport");
    case "profile":
      return runMutation(api.profiles.report, { profileId: id, ...report }, "fileReport");
    case "trip":
      return runMutation(api.trips.report, { tripId: id, ...report }, "fileReport");
  }
}

export type ReportRow = {
  id: string;
  created_at: string;
  reason: "harassment" | "hate" | "private_info" | "sexual" | "spam" | "other";
  note: string | null;
  status: "open" | "resolved" | "dismissed";
  target_type: ReportTarget;
  target_id: string;
  target_state: "deleted" | "taken_down" | "hidden" | "up";
  reported_text: string;
  photos: { url: string; alt: string }[];
  trip_id: string | null;
  trip_name: string | null;
  author_handle: string | null;
  author_display_name: string | null;
  reporter_handle: string | null;
  reporter_display_name: string | null;
  decided_at: string | null;
  decided_by_handle: string | null;
  decision_note: string | null;
};

export type DecideReportResult =
  | { ok: true }
  | {
      ok: false;
      error:
        | "not_found"
        | "invalid_decision"
        | "invalid_note"
        | "already_decided"
        | "unauthorized"
        | "unknown";
    };

/** Open reports, oldest first, so the longest-waiting one is on top. */
export async function listOpenReports(): Promise<ReportRow[]> {
  return listReports(true, 50);
}

/** The latest decisions, newest first. */
export async function listDecidedReports(limit = 20): Promise<ReportRow[]> {
  return listReports(false, limit);
}

/** How many reports are waiting, for the moderators' link on home. */
export async function countOpenReports(): Promise<number> {
  return await readQuery(api.reports.countOpen, {}, "countOpenReports");
}

/**
 * Record a moderator's decision. "resolve" takes the post down and resolves
 * every open report on it; "dismiss" closes this report and leaves the post
 * up. Who decided, when, and the note are recorded either way.
 */
export async function decideReport(
  reportId: string,
  decision: ReportDecision,
  note: string | null,
): Promise<DecideReportResult> {
  const status = await runMutation(
    api.reports.decide,
    { reportId, decision, note },
    "decideReport",
  );
  return statusResult("decideReport", status, DECIDE_REPORT_ERRORS);
}

async function listReports(open: boolean, limit: number): Promise<ReportRow[]> {
  return await readQuery(api.reports.list, { open, limit }, "listReports");
}

const FILE_REPORT_ERRORS: readonly Failure<FileReportResult>[] = [
  "not_found",
  "own_post",
  "already_reported",
  "invalid_reason",
  "invalid_note",
  "rate_limited",
  "unauthorized",
];
const DECIDE_REPORT_ERRORS: readonly Failure<DecideReportResult>[] = [
  "not_found",
  "invalid_decision",
  "invalid_note",
  "already_decided",
  "unauthorized",
];
