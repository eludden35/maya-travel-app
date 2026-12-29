"use client"

import Link from "next/link"
import { useState } from "react"
import { AppShell } from "@/components/jettison/app-shell"
import { members } from "@/lib/jettison-data"
import { ShieldIcon, MapPinIcon } from "@/components/jettison/icons"
import { cn } from "@/lib/utils"

const submission = {
  author: { ...members.evan, name: "Evan Mills" },
  submittedAgo: "2m ago",
  image: "/jettison/posts/desert-days.jpg",
  imageAlt:
    "Joshua trees silhouetted against a golden desert sunset with rocky boulders.",
  location: "Hidden Valley, Joshua Tree NP",
  date: "Jun 6",
  caption: "Desert light never misses.",
  tags: ["#joshuatree", "#goldenhour", "#desertvibes"],
}

const reasons = [
  { key: "off-topic", label: "Off-topic" },
  { key: "inappropriate", label: "Inappropriate content" },
  { key: "low-quality", label: "Low quality / blurry" },
  { key: "duplicate", label: "Duplicate / spam" },
]

export default function ModerationPage() {
  const [decision, setDecision] = useState<"none" | "approved" | "rejected">(
    "none",
  )
  const [reason, setReason] = useState<string | null>(null)

  return (
    <AppShell unreadCount={3} mobileExtras={null}>
      <div className="max-w-3xl xl:max-w-5xl mx-auto">
        {/* Top bar */}
        <header className="flex items-center justify-between gap-3 mb-5">
          <Link
            href="/"
            aria-label="Back"
            className="h-10 w-10 inline-flex items-center justify-center rounded-full text-secondary hover:bg-card hover:text-ink"
          >
            <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
              <path d="M15 6l-6 6 6 6" />
            </svg>
          </Link>
          <h1 className="font-display text-xl sm:text-2xl text-ink leading-tight">
            Moderation
          </h1>
          <button
            type="button"
            aria-label="More"
            className="h-10 w-10 inline-flex items-center justify-center rounded-full text-secondary hover:bg-card hover:text-ink"
          >
            <svg viewBox="0 0 24 24" className="h-5 w-5" fill="currentColor">
              <circle cx="5" cy="12" r="1.6" />
              <circle cx="12" cy="12" r="1.6" />
              <circle cx="19" cy="12" r="1.6" />
            </svg>
          </button>
        </header>

        {/* Founder Tools card */}
        <div className="rounded-xl border border-hairline bg-card/50 px-4 py-3 flex items-center gap-3 mb-5">
          <ShieldIcon className="h-5 w-5 text-ember shrink-0" />
          <div className="min-w-0 flex-1">
            <p className="font-display text-base text-ink leading-tight">
              Founder Tools
            </p>
            <p className="text-xs text-secondary">
              You&apos;re reviewing posts from the community.
            </p>
          </div>
        </div>

        {/* Two-column layout on lg+: queue + reason picker */}
        <div className="grid lg:grid-cols-[minmax(0,1fr)_300px] gap-5">
          <div className="min-w-0 space-y-5">
            {/* Stat */}
            <div className="flex items-center justify-between gap-3 rounded-xl border border-hairline bg-paper px-4 sm:px-5 py-4">
              <div className="flex items-baseline gap-3">
                <span className="font-display text-5xl sm:text-6xl text-ember leading-none tabular-nums">
                  42
                </span>
                <div>
                  <p className="font-display text-base text-ink">
                    postcards waiting
                  </p>
                  <p className="text-xs text-secondary">Updated just now</p>
                </div>
              </div>
              <button
                type="button"
                aria-label="Filters"
                className="h-10 w-10 inline-flex items-center justify-center rounded-full text-secondary hover:bg-card hover:text-ink"
              >
                <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
                  <line x1="4" y1="6" x2="20" y2="6" />
                  <line x1="4" y1="12" x2="14" y2="12" />
                  <line x1="4" y1="18" x2="9" y2="18" />
                  <circle cx="17" cy="6" r="2" fill="currentColor" />
                  <circle cx="17" cy="12" r="2" fill="currentColor" />
                  <circle cx="13" cy="18" r="2" fill="currentColor" />
                </svg>
              </button>
            </div>

            {/* Submission card */}
            <article
              className={cn(
                "rounded-xl border bg-paper overflow-hidden transition-colors",
                decision === "approved" && "border-success/50",
                decision === "rejected" && "border-error/50",
                decision === "none" && "border-hairline",
              )}
            >
              <div className="flex items-center gap-3 px-4 sm:px-5 py-3 border-b border-hairline">
                <img
                  src={submission.author.avatar || "/placeholder.svg"}
                  alt=""
                  className="h-10 w-10 rounded-full object-cover"
                />
                <div className="min-w-0 flex-1">
                  <p className="font-display text-[15px] text-ink leading-tight">
                    {submission.author.name}
                  </p>
                  <p className="text-xs text-secondary">
                    Submitted {submission.submittedAgo}
                  </p>
                </div>
                <button
                  type="button"
                  aria-label="More"
                  className="h-9 w-9 inline-flex items-center justify-center rounded-full text-secondary hover:bg-card hover:text-ink"
                >
                  <svg viewBox="0 0 24 24" className="h-5 w-5" fill="currentColor">
                    <circle cx="5" cy="12" r="1.6" />
                    <circle cx="12" cy="12" r="1.6" />
                    <circle cx="19" cy="12" r="1.6" />
                  </svg>
                </button>
              </div>

              <div className="aspect-[5/3] sm:aspect-[16/9] overflow-hidden bg-card">
                <img
                  src={submission.image || "/placeholder.svg"}
                  alt={submission.imageAlt}
                  className="h-full w-full object-cover"
                />
              </div>

              <div className="px-4 sm:px-5 py-4">
                <div className="flex items-center justify-between gap-3 mb-2">
                  <div className="flex items-center gap-1.5 text-xs text-secondary min-w-0">
                    <MapPinIcon className="h-3.5 w-3.5 text-ember shrink-0" />
                    <span className="truncate">{submission.location}</span>
                  </div>
                  <span className="text-xs text-secondary shrink-0">
                    {submission.date}
                  </span>
                </div>
                <p className="font-display text-lg text-ink mb-2">
                  {submission.caption}
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {submission.tags.map((t) => (
                    <span
                      key={t}
                      className="rounded-full bg-card px-2.5 py-0.5 text-xs text-secondary"
                    >
                      {t}
                    </span>
                  ))}
                </div>
              </div>

              {/* Actions footer */}
              <div className="border-t border-hairline px-4 sm:px-5 py-3 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setDecision("approved")}
                  className={cn(
                    "inline-flex items-center gap-2 rounded-md px-4 py-2 text-sm font-medium transition-colors",
                    decision === "approved"
                      ? "bg-success text-paper"
                      : "bg-success/10 text-success hover:bg-success/15",
                  )}
                >
                  <kbd className="font-mono text-[10px] rounded bg-paper/40 px-1.5 py-0.5 border border-current/20">
                    A
                  </kbd>
                  Approve
                </button>
                <button
                  type="button"
                  onClick={() => setDecision("rejected")}
                  className={cn(
                    "inline-flex items-center gap-2 rounded-md px-4 py-2 text-sm font-medium transition-colors",
                    decision === "rejected"
                      ? "bg-error text-paper"
                      : "bg-error/10 text-error hover:bg-error/15",
                  )}
                >
                  <kbd className="font-mono text-[10px] rounded bg-paper/40 px-1.5 py-0.5 border border-current/20">
                    R
                  </kbd>
                  Reject
                </button>
              </div>
            </article>
          </div>

          {/* Reason picker — sticky on desktop, below on mobile */}
          <aside className="lg:sticky lg:top-6 lg:self-start space-y-5">
            <div className="rounded-xl border border-hairline bg-paper p-4">
              <p className="font-display text-base text-ink mb-3">
                Reject reason
              </p>
              <ul className="space-y-1.5">
                {reasons.map((r, i) => (
                  <li key={r.key}>
                    <button
                      type="button"
                      onClick={() => {
                        setReason(r.key)
                        setDecision("rejected")
                      }}
                      className={cn(
                        "w-full flex items-center gap-3 rounded-lg px-3 py-2 text-left transition-colors",
                        reason === r.key
                          ? "bg-ember/10 text-ink"
                          : "hover:bg-card/60 text-body",
                      )}
                    >
                      <kbd
                        className={cn(
                          "h-6 w-6 inline-flex items-center justify-center rounded font-mono text-xs shrink-0",
                          reason === r.key
                            ? "bg-ember text-paper"
                            : "bg-card text-secondary",
                        )}
                      >
                        {i + 1}
                      </kbd>
                      <span className="text-sm">{r.label}</span>
                    </button>
                  </li>
                ))}
              </ul>
            </div>

            {/* Keyboard shortcuts */}
            <div className="rounded-xl border border-hairline bg-card/40 p-4">
              <p className="text-xs uppercase tracking-[0.16em] text-secondary mb-3">
                Keyboard shortcuts
              </p>
              <ul className="space-y-2 text-sm">
                <li className="flex items-center gap-2">
                  <kbd className="h-6 min-w-6 px-1.5 inline-flex items-center justify-center rounded bg-paper ring-1 ring-hairline font-mono text-xs">
                    A
                  </kbd>
                  <span className="text-secondary">Approve</span>
                </li>
                <li className="flex items-center gap-2">
                  <kbd className="h-6 min-w-6 px-1.5 inline-flex items-center justify-center rounded bg-paper ring-1 ring-hairline font-mono text-xs">
                    R
                  </kbd>
                  <span className="text-secondary">Reject</span>
                </li>
                <li className="flex items-center gap-2">
                  <kbd className="h-6 min-w-6 px-1.5 inline-flex items-center justify-center rounded bg-paper ring-1 ring-hairline font-mono text-xs">
                    1–4
                  </kbd>
                  <span className="text-secondary">Reason</span>
                </li>
                <li className="flex items-center gap-2">
                  <kbd className="h-6 min-w-6 px-1.5 inline-flex items-center justify-center rounded bg-paper ring-1 ring-hairline font-mono text-xs">
                    →
                  </kbd>
                  <span className="text-secondary">Next</span>
                </li>
              </ul>
            </div>
          </aside>
        </div>
      </div>
    </AppShell>
  )
}
