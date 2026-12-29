import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { decideReportAction } from "@/app/_actions/reports-actions";
import { PostTime } from "@/app/_components/post-time";
import { ReportDecision } from "@/app/admin/reports/_components/report-decision";
import { AppShell } from "@/components/jettison/app-shell";
import { ShieldIcon } from "@/components/jettison/icons";
import { PageHeader } from "@/components/jettison/page-header";
import { reportReasonLabel } from "@/lib/post-fields";
import { requireProfileFor } from "@/lib/profiles";
import { listDecidedReports, listOpenReports, type ReportRow, type ReportTarget } from "@/lib/reports";

export const metadata: Metadata = {
  title: "Moderation · Jettison",
};

const HEADING =
  "text-sm tracking-[0.12em] text-secondary uppercase";

const NOTE_STATE: Record<string, string> = {
  up: "Still up",
  hidden: "Hidden until you decide",
  taken_down: "Taken down",
  deleted: "Deleted by its author",
};

const TARGET: Record<ReportTarget, string> = {
  trip_post: "post",
  comment: "comment",
  message: "message",
  profile: "profile",
  trip: "trip",
};

/** What taking it down does. */
const EFFECT: Record<ReportTarget, string> = {
  trip_post: "Taking it down hides it from everyone but its author.",
  comment: "Taking it down hides it from everyone but its author.",
  message: "Taking it down hides it from the person who got it.",
  profile: "Taking it down removes the photo and the bio. The name and account stay.",
  trip: "Taking it down makes the trip private and removes its cover.",
};

/**
 * Reports from trip members, for moderators only (Bead tripplanner-2o5.6;
 * test plan S6 step 3). At UAT-1 the founder is the only moderator.
 *
 * - Signed out: sign-in first. Signed in but not a moderator: "not found",
 *   the same page as for any address that doesn't exist (S6-N3). The
 *   database checks again: `list_reports` gives a non-moderator no rows and
 *   `decide_report` refuses them.
 * - Open reports come oldest first, each with the reported note as it was
 *   when reported (a copy, kept even if the note or trip is deleted), its
 *   trip, its author and the reporter. Never an amount or balance (S6-N4).
 * - Below them, the latest decisions: outcome, who and when.
 */
export default async function ReportsPage() {
  const profile = await requireProfileFor("/admin/reports");
  if (!profile.is_moderator) {
    notFound();
  }

  const [open, decided] = await Promise.all([
    listOpenReports(),
    listDecidedReports(),
  ]);

  return (
    <AppShell profile={profile}>
      <div className="mx-auto flex max-w-3xl flex-col gap-6">
        <div>
          <PageHeader title="Moderation" backHref="/" backLabel="Home" />
          <div className="flex items-center gap-3 rounded-xl border border-hairline bg-card/50 px-4 py-3">
            <ShieldIcon className="h-5 w-5 shrink-0 text-ember" />
            <p className="text-sm text-secondary">
              You&apos;re reviewing what people have reported.
            </p>
          </div>
        </div>

        <p
          aria-live="polite"
          className="flex items-baseline gap-3 rounded-xl border border-hairline bg-paper px-5 py-4"
        >
          <span className="font-display text-6xl leading-none tabular-nums text-ember">
            {open.length}
          </span>{" "}
          <span className="font-display text-lg text-ink">
            {open.length === 0
              ? "waiting. All quiet."
              : open.length === 1
                ? "report waiting"
                : "reports waiting"}
          </span>
        </p>

        {open.length > 0 ? (
          <section aria-labelledby="open-reports" className="flex flex-col gap-4">
            <h2 id="open-reports" className={HEADING}>
              Waiting <span className="text-ink tabular-nums">· {open.length}</span>
            </h2>
            <ol className="flex flex-col gap-6">
              {open.map((report) => (
                <li key={report.id}>
                  <OpenReport report={report} />
                </li>
              ))}
            </ol>
          </section>
        ) : null}

        <section aria-labelledby="decided-reports" className="flex flex-col gap-4">
          <h2 id="decided-reports" className={HEADING}>
            Recently decided
          </h2>
          {decided.length === 0 ? (
            <p className="text-sm text-secondary">No decisions yet.</p>
          ) : (
            <ol className="rounded-xl border border-hairline bg-paper divide-y divide-hairline">
              {decided.map((report) => (
                <li key={report.id} className="flex flex-col gap-1 px-4 py-3">
                  <p className="text-sm">
                    <span className="font-medium">
                      {report.status === "resolved" ? "Resolved" : "Dismissed"}
                    </span>{" "}
                    by {handleOf(report.decided_by_handle)}
                    {report.decided_at ? (
                      <>
                        {" · "}
                        <PostTime createdAt={report.decided_at} />
                      </>
                    ) : null}
                  </p>
                  <p className="text-sm text-secondary line-clamp-2 wrap-anywhere">
                    {reportReasonLabel(report.reason)}: {report.reported_text}
                  </p>
                  <p className="font-mono text-xs text-secondary">
                    {NOTE_STATE[report.target_state]?? report.target_state}
                  </p>
                  {report.decision_note ? (
                    <p className="text-sm italic whitespace-pre-line wrap-anywhere">
                      {report.decision_note}
                    </p>
                  ) : null}
                </li>
              ))}
            </ol>
          )}
        </section>
      </div>
    </AppShell>
  );
}

function OpenReport({ report }: { report: ReportRow }) {
  const author = report.author_display_name ?? "A deleted account";
  const titleId = `report-${report.id}`;

  return (
    <article
      aria-labelledby={titleId}
      className="flex flex-col gap-4 rounded-xl border border-hairline bg-paper p-5"
    >
      <header className="flex flex-col gap-1">
        <h3 id={titleId} className="font-display text-2xl leading-tight">
          {reportReasonLabel(report.reason)}
          <span className="text-secondary"> · {TARGET[report.target_type]}</span>
        </h3>
        <p className="text-sm text-secondary wrap-anywhere">
          Reported by {report.reporter_display_name ?? "a deleted account"}
          {report.reporter_handle ? (
            <span className="font-mono text-xs"> @{report.reporter_handle}</span>
          ) : null}
          {" · "}
          <PostTime createdAt={report.created_at} />
        </p>
      </header>

      {report.note ? (
        <p className="border-l-2 border-ember/50 pl-3 text-sm whitespace-pre-line wrap-anywhere">
          {report.note}
        </p>
      ) : null}

      <figure className="flex flex-col gap-3 rounded-xl border border-dashed border-hairline bg-card/50 p-4">
        <blockquote className="whitespace-pre-line wrap-anywhere leading-relaxed text-body">
          {report.reported_text}
        </blockquote>
        {report.photos.length > 0 ? (
          <ul className="grid grid-cols-2 gap-2 sm:grid-cols-3">
            {report.photos.map((photo) => (
              <li key={photo.url}>
                <a href={photo.url} target="_blank" rel="noreferrer" aria-label={`Open full size: ${photo.alt || "photo"}`}>
                  {/* eslint-disable-next-line @next/next/no-img-element -- already sized on upload */}
                  <img src={photo.url} alt={photo.alt} className="aspect-square w-full rounded-md object-cover" />
                </a>
              </li>
            ))}
          </ul>
        ) : null}
        <figcaption className="flex flex-col gap-1 text-sm text-secondary">
          <span className="wrap-anywhere">
            <span aria-hidden="true">— </span>
            {author}
            {report.author_handle ? (
              <span className="font-mono text-xs"> @{report.author_handle}</span>
            ) : null}
            {report.target_type === "message" ? " in a direct message" : null}
            {report.target_type === "profile" || report.target_type === "message" ? null : (
              <>
                {" in "}
                <span className="text-ink">{report.trip_name ?? "a deleted trip"}</span>
              </>
            )}
          </span>
          <span className="self-start font-mono text-xs uppercase tracking-[0.15em] px-2 py-1 rounded border border-hairline">
            {NOTE_STATE[report.target_state] ?? report.target_state}
          </span>
        </figcaption>
      </figure>

      <ReportDecision
        action={decideReportAction.bind(null, report.id)}
        subject={`${author}'s ${TARGET[report.target_type]}`}
        effect={EFFECT[report.target_type]}
        isUp={report.target_state === "up" || report.target_state === "hidden"}
      />
    </article>
  );
}

function handleOf(handle: string | null): string {
  return handle ? `@${handle}` : "a deleted account";
}
