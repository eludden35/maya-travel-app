import "server-only";

import { api } from "@/convex/_generated/api";
import { readQuery, runMutation } from "@/lib/convex/server";
import type { ReportDecision } from "@/lib/post-fields";
import { statusResult, type Failure } from "@/lib/rpc-result";

/**
 * Server-only helpers for the moderators' reports page (Bead
 * tripplanner-2o5.6). Members file reports through `reportTripPost` in
 * `lib/trip-posts.ts`.
 *
 * Moderators are checked in convex/posts.ts, not here: `listReports` and
 * `countOpenReports` answer only a moderator (about the caller only), and
 * `decideReport` answers anyone else `not_found`. The page also checks the
 * viewer's own `is_moderator` before it renders, which no one can set for
 * themselves.
 *
 * A moderator who isn't in a trip reads only what was reported from it,
 * never its other posts, and never an amount (test plan S6-N4).
 */

export type ReportRow = {
  id: string;
  created_at: string;
  reason: "harassment" | "hate" | "private_info" | "sexual" | "spam" | "other";
  note: string | null;
  status: "open" | "resolved" | "dismissed";
  target_type: "trip_post";
  target_id: string;
  target_state: "deleted" | "taken_down" | "up";
  reported_text: string;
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
  return await readQuery(api.posts.countOpenReports, {}, "countOpenReports");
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
    api.posts.decideReport,
    { reportId, decision, note },
    "decideReport",
  );
  return statusResult("decideReport", status, DECIDE_REPORT_ERRORS);
}

async function listReports(open: boolean, limit: number): Promise<ReportRow[]> {
  return await readQuery(api.posts.listReports, { open, limit }, "listReports");
}

const DECIDE_REPORT_ERRORS: readonly Failure<DecideReportResult>[] = [
  "not_found",
  "invalid_decision",
  "invalid_note",
  "already_decided",
  "unauthorized",
];
