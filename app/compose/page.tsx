"use client"

import { Suspense, useMemo, useState } from "react"
import Link from "next/link"
import { useSearchParams } from "next/navigation"
import { AppShell } from "@/components/jettison/app-shell"
import { tripsBySlug, trips } from "@/lib/jettison-data"
import { PaperPlaneIcon } from "@/components/jettison/icons"
import { cn } from "@/lib/utils"

const CAPTION_MAX = 220
const ALT_MAX = 250

const moments = [
  { id: "m1", label: "Haneda Arrival", time: "May 16 · 2pm", thumb: "/jettison/posts/temple-strolls.jpg" },
  { id: "m2", label: "Shibuya Crossing", time: "May 17 · 7pm", thumb: "/jettison/posts/neon-nights.jpg" },
  { id: "m3", label: "Golden Gai", time: "May 18 · 9pm", thumb: "/jettison/posts/izakaya.jpg" },
  { id: "m4", label: "TeamLab Planets", time: "May 19 · 10am", thumb: "/jettison/posts/desert-days.jpg" },
]

export default function ComposePage() {
  return (
    <Suspense>
      <ComposeInner />
    </Suspense>
  )
}

function ComposeInner() {
  const params = useSearchParams()
  const slug = params?.get("trip") ?? "tokyo-long-weekend"
  const trip = tripsBySlug[slug] ?? trips[0]

  const [caption, setCaption] = useState("Neon nights and no wrong turns.")
  const [alt, setAlt] = useState(
    "Crowded Shibuya Crossing at dusk with neon billboards and people walking in all directions.",
  )
  const [momentId, setMomentId] = useState("m2")
  const [visibility, setVisibility] = useState<"trip" | "followers" | "public">("trip")

  const selectedMoment = useMemo(
    () => moments.find((m) => m.id === momentId) ?? moments[1],
    [momentId],
  )

  // Right-rail surfaces; reflowed below main content on mobile/tablet by AppShell.
  const rightRail = (
    <div className="flex flex-col gap-4">
      <PostingOptionsCard value={visibility} onChange={setVisibility} />
      <DraftCard />
      <MomentsCard
        items={moments}
        selectedId={momentId}
        onSelect={setMomentId}
      />
    </div>
  )

  return (
    <AppShell rightRail={rightRail}>
      {/* Page sub-header — back, title, selected trip pill */}
      <header className="flex flex-wrap items-center gap-3 mb-5">
        <Link
          href="/"
          aria-label="Back to feed"
          className="inline-flex h-10 w-10 items-center justify-center rounded-full text-secondary hover:bg-card hover:text-ink"
        >
          <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M15 6l-6 6 6 6" />
          </svg>
        </Link>
        <h1 className="font-display text-2xl sm:text-3xl text-ink leading-none">
          Write a postcard
        </h1>

        <Link
          href={`/trips/${trip.slug}`}
          className="ml-auto inline-flex items-center gap-2.5 rounded-full border border-hairline bg-card pl-1.5 pr-3 py-1.5 hover:border-ink/20 transition-colors min-h-10"
        >
          <span className="inline-flex h-8 w-10 shrink-0 items-center justify-center rounded border border-hairline bg-paper px-1 text-[9px] leading-tight font-mono uppercase tracking-wider text-ink whitespace-pre-line text-center">
            {trip.stamp.code}
          </span>
          <span className="flex flex-col min-w-0">
            <span className="font-display text-[13px] sm:text-sm text-ink leading-tight truncate">
              {trip.name}
            </span>
            <span className="text-[11px] text-secondary leading-tight">
              {trip.dateRange}
            </span>
          </span>
        </Link>
      </header>

      <div className="grid gap-5">
        {/* Hero image */}
        <figure className="relative overflow-hidden rounded-xl border border-hairline bg-card">
          <img
            src={trip.cover || "/placeholder.svg"}
            alt={trip.coverAlt}
            className="block w-full h-[260px] sm:h-[360px] lg:h-[440px] object-cover"
          />
          <span className="absolute right-3 top-3 rotate-[6deg]">
            <span className="block rounded-md border border-hairline bg-paper/95 px-2.5 py-1.5 text-center font-mono text-[10px] uppercase tracking-widest text-ink shadow-sm">
              <span className="block">Shibuya</span>
              <span className="block">Crossing</span>
              <span className="block text-[8px] text-secondary mt-0.5">
                May 17 (JPN)
              </span>
            </span>
          </span>
        </figure>

        {/* Caption */}
        <FieldCard label="Caption" counter={`${caption.length}/${CAPTION_MAX}`}>
          <textarea
            value={caption}
            onChange={(e) => setCaption(e.target.value.slice(0, CAPTION_MAX))}
            rows={3}
            placeholder="Say something about this moment…"
            className="w-full resize-none bg-transparent text-base sm:text-lg text-ink leading-relaxed placeholder:text-secondary focus:outline-none"
          />
        </FieldCard>

        {/* Tag moment */}
        <FieldCard label="Tag this to a moment">
          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-3 rounded-md border border-hairline bg-paper px-2.5 py-1.5 min-h-10">
              <img
                src={selectedMoment.thumb || "/placeholder.svg"}
                alt=""
                className="h-7 w-9 rounded object-cover"
              />
              <select
                value={momentId}
                onChange={(e) => setMomentId(e.target.value)}
                aria-label="Choose a moment"
                className="bg-transparent text-sm text-ink focus:outline-none pr-1"
              >
                {moments.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.time.replace(" · ", " · ")} · {m.label}
                  </option>
                ))}
              </select>
            </div>
            <button
              type="button"
              className="inline-flex items-center gap-1.5 text-sm text-ember hover:underline"
            >
              <PennantSmall />
              <span>Add new moment</span>
            </button>
          </div>
        </FieldCard>

        {/* Alt text */}
        <FieldCard
          label={
            <span className="flex items-center gap-1.5">
              Alt text
              <span className="text-secondary text-xs font-normal">(for accessibility)</span>
              <HelpDot />
            </span>
          }
          counter={`${alt.length}/${ALT_MAX}`}
        >
          <textarea
            value={alt}
            onChange={(e) => setAlt(e.target.value.slice(0, ALT_MAX))}
            rows={3}
            placeholder="Describe the image for screen readers."
            className="w-full resize-none bg-transparent text-sm sm:text-[15px] text-ink leading-relaxed placeholder:text-secondary focus:outline-none"
          />
        </FieldCard>

        {/* Spacer so sticky bar never overlaps the last field on tall mobiles */}
        <div className="h-2" />
      </div>

      {/* Sticky action bar — lifted above mobile tab bar; flush bottom on lg+ */}
      <div
        className="sticky bottom-[calc(64px+env(safe-area-inset-bottom)+8px)] lg:bottom-4 z-30 flex items-center justify-end gap-3 mt-4 px-4 sm:px-5 py-3 rounded-xl border border-hairline bg-card/95 backdrop-blur shadow-[0_-2px_24px_-12px_rgba(31,28,24,0.25)]"
      >
        {/* Make full-width on smallest screens for thumb-reach */}
        <span className="hidden sm:block flex-1 text-xs text-secondary">
          Posting to <span className="font-medium text-ink">{trip.name}</span>
        </span>
        <button
          type="button"
          className="inline-flex items-center justify-center rounded-md border border-hairline bg-paper px-4 py-2.5 text-sm font-medium text-ink hover:bg-card min-h-11"
        >
          Save draft
        </button>
        <button
          type="button"
          className="inline-flex items-center justify-center gap-2 rounded-md bg-ember px-5 py-2.5 text-sm font-medium text-paper hover:bg-ember/90 min-h-11 shadow-[0_8px_18px_-8px_rgba(217,83,30,0.55)]"
        >
          <PaperPlaneIcon className="h-4 w-4" />
          <span>Mail it</span>
        </button>
      </div>

    </AppShell>
  )
}

/* ──────────────────────────── Form helpers ─────────────────────────── */

function FieldCard({
  label,
  counter,
  children,
}: {
  label: React.ReactNode
  counter?: string
  children: React.ReactNode
}) {
  return (
    <div className="rounded-xl border border-hairline bg-card px-4 sm:px-5 py-4">
      <div className="flex items-center justify-between gap-3 mb-2">
        <span className="text-xs font-medium uppercase tracking-wider text-secondary">
          {label}
        </span>
        {counter ? (
          <span className="text-xs text-secondary tabular-nums">{counter}</span>
        ) : null}
      </div>
      {children}
    </div>
  )
}

function HelpDot() {
  return (
    <span
      aria-hidden="true"
      className="inline-flex h-4 w-4 items-center justify-center rounded-full border border-hairline text-[9px] text-secondary"
    >
      ?
    </span>
  )
}

function PennantSmall() {
  return (
    <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M6 4v16" />
      <path d="M6 5h12l-3 3 3 3H6" fill="currentColor" />
    </svg>
  )
}

/* ──────────────────────── Right-rail surfaces ──────────────────────── */

function PostingOptionsCard({
  value,
  onChange,
}: {
  value: "trip" | "followers" | "public"
  onChange: (v: "trip" | "followers" | "public") => void
}) {
  const labels: Record<typeof value, { label: string; sub: string }> = {
    trip: { label: "Trip members", sub: "Only people on this trip" },
    followers: { label: "Followers", sub: "Visible in your feed" },
    public: { label: "Public", sub: "Anyone on Jettison" },
  } as const

  return (
    <section className="rounded-xl border border-hairline bg-card p-4">
      <h3 className="font-display text-base text-ink mb-1">Posting options</h3>
      <p className="text-xs text-secondary mb-3">Who can see this</p>

      <div className="flex flex-col gap-1.5">
        {(["trip", "followers", "public"] as const).map((opt) => {
          const isActive = value === opt
          return (
            <button
              key={opt}
              type="button"
              onClick={() => onChange(opt)}
              aria-pressed={isActive}
              className={cn(
                "flex items-center justify-between gap-3 rounded-md border px-3 py-2.5 text-left transition-colors min-h-11",
                isActive
                  ? "border-ember bg-ember-soft"
                  : "border-hairline bg-paper hover:border-ink/20",
              )}
            >
              <span className="flex items-center gap-2.5 min-w-0">
                <span className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-hairline bg-card text-secondary">
                  {opt === "trip" ? <UsersIcon /> : opt === "followers" ? <PennantSmall /> : <GlobeIcon />}
                </span>
                <span className="min-w-0">
                  <span className="block text-sm font-medium text-ink leading-tight">
                    {labels[opt].label}
                  </span>
                  <span className="block text-[11px] text-secondary leading-tight">
                    {labels[opt].sub}
                  </span>
                </span>
              </span>
              {opt === "trip" ? <LockIcon className="h-4 w-4 text-secondary" /> : null}
            </button>
          )
        })}
      </div>
    </section>
  )
}

function DraftCard() {
  return (
    <section className="flex items-center gap-3 rounded-xl border border-hairline bg-card p-4">
      <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-md border border-hairline bg-paper text-ember">
        <PinIcon />
      </span>
      <div className="min-w-0">
        <p className="font-display text-base text-ink leading-tight">Draft</p>
        <p className="text-xs text-secondary mt-0.5">Auto-saved just now</p>
      </div>
    </section>
  )
}

function MomentsCard({
  items,
  selectedId,
  onSelect,
}: {
  items: typeof moments
  selectedId: string
  onSelect: (id: string) => void
}) {
  return (
    <section className="rounded-xl border border-hairline bg-card p-4">
      <h3 className="font-display text-base text-ink mb-3">Recent trip moments</h3>
      <ul className="flex flex-col gap-2">
        {items.map((m) => {
          const isActive = m.id === selectedId
          return (
            <li key={m.id}>
              <button
                type="button"
                onClick={() => onSelect(m.id)}
                aria-pressed={isActive}
                className={cn(
                  "flex w-full items-center gap-3 rounded-md border bg-paper px-2 py-1.5 text-left transition-colors min-h-12",
                  isActive
                    ? "border-ember ring-2 ring-ember/30"
                    : "border-hairline hover:border-ink/20",
                )}
              >
                <img
                  src={m.thumb || "/placeholder.svg"}
                  alt=""
                  className="h-9 w-12 rounded object-cover"
                />
                <span className="min-w-0 flex-1">
                  <span className="block text-sm text-ink leading-tight truncate">
                    {m.label}
                  </span>
                  <span className="block text-[11px] text-secondary leading-tight">
                    {m.time}
                  </span>
                </span>
                {isActive ? (
                  <span className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-ember text-paper">
                    <svg viewBox="0 0 24 24" className="h-3 w-3" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
                      <path d="M5 12l4 4 10-10" />
                    </svg>
                  </span>
                ) : null}
              </button>
            </li>
          )
        })}
      </ul>

      <button
        type="button"
        className="mt-3 w-full rounded-md border border-hairline bg-paper px-3 py-2 text-sm text-ink hover:border-ink/20 min-h-10"
      >
        View all moments
      </button>
    </section>
  )
}

/* Inline icons */
function UsersIcon() {
  return (
    <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <circle cx="9" cy="9" r="3" />
      <path d="M3 19c1-3 3.5-4 6-4s5 1 6 4" />
      <circle cx="17" cy="8" r="2.5" />
      <path d="M15 17c.5-1.8 2-2.5 4-2.5" />
    </svg>
  )
}
function GlobeIcon() {
  return (
    <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <circle cx="12" cy="12" r="9" />
      <path d="M3 12h18M12 3c2.5 3 2.5 15 0 18M12 3c-2.5 3-2.5 15 0 18" />
    </svg>
  )
}
function LockIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <rect x="5" y="11" width="14" height="9" rx="2" />
      <path d="M8 11V8a4 4 0 018 0v3" />
    </svg>
  )
}
function PinIcon() {
  return (
    <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M12 3l3 6 6 1-4.5 4.5L18 21l-6-3-6 3 1.5-6.5L3 10l6-1z" />
    </svg>
  )
}
