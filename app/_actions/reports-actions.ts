"use server";

import { revalidatePath } from "next/cache";

import { readDecisionNote, readReport, type ReportDecision } from "@/lib/post-fields";
import { decideReport, fileReport, type ReportTarget } from "@/lib/reports";
import { isRecordId } from "@/lib/record-id";

export type ReportFormState = { error: string | null; reported: boolean };

/** Reports something to the moderators. */
export async function fileReportAction(
  target: ReportTarget,
  id: string,
  _previous: ReportFormState,
  formData: FormData,
): Promise<ReportFormState> {
  if (!isRecordId(id)) return { error: REPORT_COPY.not_found, reported: false };
  const { reason, note } = readReport(formData);
  const result = await fileReport(target, id, reason, note);
  // Reporting twice lands where reporting once does.
  if (!result.ok && result.error !== "already_reported") {
    return { error: REPORT_COPY[result.error], reported: false };
  }
  revalidatePath("/", "layout");
  return { error: null, reported: true };
}

/**
 * Server Action for a moderator's decision on a report (Bead
 * tripplanner-2o5.6). `reports.decide` checks that the caller is a moderator;
 * anyone else gets the same "not available" answer as for a report that
 * doesn't exist. The pressed button names the decision.
 */

export type DecisionState = { error: string | null };

export async function decideReportAction(
  reportId: string,
  _previous: DecisionState,
  formData: FormData,
): Promise<DecisionState> {
  const decision = formData.get("decision");
  if (!isRecordId(reportId)) {
    return { error: DECISION_COPY.not_found };
  }
  if (!isDecision(decision)) {
    return { error: DECISION_COPY.invalid_decision };
  }
  const result = await decideReport(
    reportId,
    decision,
    readDecisionNote(formData),
  );
  // Someone else got there first; the page will show their decision.
  if (!result.ok && result.error !== "already_decided") {
    return { error: DECISION_COPY[result.error] };
  }
  revalidatePath("/admin/reports");
  revalidatePath("/");
  return { error: null };
}

function isDecision(value: unknown): value is ReportDecision {
  return value === "resolve" || value === "dismiss";
}

const DECISION_COPY = {
  not_found: "This report isn't available anymore.",
  invalid_decision: "Choose a decision first.",
  invalid_note: "Keep the note under 1,000 characters.",
  unauthorized: "Your session ended. Sign in again to keep going.",
  unknown: "Something went wrong, so nothing was recorded. Please try again.",
} as const;

const REPORT_COPY = {
  not_found: "This isn't available anymore.",
  own_post: "That's your own.",
  invalid_reason: "Pick the reason that fits best.",
  invalid_note: "Keep the note under 500 characters.",
  rate_limited: "You've sent a lot of reports this hour. Try again in a little while.",
  unauthorized: "Your session ended. Sign in again to keep going.",
  unknown: "Something went wrong, so the report wasn't sent. Please try again.",
} as const;
