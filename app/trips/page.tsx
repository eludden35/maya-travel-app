"use client"

import Link from "next/link"
import { useState } from "react"
import { AppShell } from "@/components/jettison/app-shell"
import { AvatarStack } from "@/components/jettison/avatar-stack"
import { useCreateFlow } from "@/components/jettison/create-flow"
import { trips } from "@/lib/jettison-data"
import { cn } from "@/lib/utils"

function VisibilityBadge({ v }: { v: "private" | "unlisted" | "public" }) {
  const config = {
    private: {
      label: "private",
      icon: (
        <svg viewBox="0 0 24 24" className="h-3 w-3" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
          <rect x="5" y="11" width="14" height="9" rx="2" />
          <path d="M8 11V8a4 4 0 018 0v3" />
        </svg>
      ),
    },
    unlisted: {
      label: "unlisted",
      icon: (
        <svg viewBox="0 0 24 24" className="h-3 w-3" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
          <path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z" />
          <circle cx="12" cy="12" r="3" />
          <path d="M3 3l18 18" />
        </svg>
      ),
    },
    public: {
      label: "public",
      icon: (
        <svg viewBox="0 0 24 24" className="h-3 w-3" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
          <circle cx="12" cy="12" r="9" />
          <path d="M3 12h18M12 3a14 14 0 010 18M12 3a14 14 0 000 18" />
        </svg>
      ),
    },
  }[v]

  return (
    <span className="inline-flex items-center gap-1 rounded-full bg-paper/80 ring-1 ring-hairline px-2 py-0.5 text-[11px] font-medium text-secondary">
      <span className="text-ember">{config.icon}</span>
      {config.label}
    </span>
  )
}

function TripRow({ trip }: { trip: (typeof trips)[number] }) {
  return (
    <Link
      href={`/trips/${trip.slug}`}
      className="group block rounded-xl border border-hairline bg-paper p-3 sm:p-4 hover:border-ember/40 hover:shadow-[0_8px_24px_-16px_rgba(122,95,60,0.35)] transition-all"
    >
      <div className="flex gap-3 sm:gap-4">
        {/* Cover */}
        <div className="relative h-28 w-28 sm:h-32 sm:w-32 shrink-0 overflow-hidden rounded-lg bg-card">
          <img
            src={trip.cover || "/placeholder.svg"}
            alt={trip.coverAlt}
            className="h-full w-full object-cover"
          />
        </div>

        {/* Body */}
        <div className="min-w-0 flex-1 flex flex-col">
          <div className="flex items-start justify-between gap-2">
            <VisibilityBadge v={trip.visibility} />
            <svg
              viewBox="0 0 24 24"
              aria-hidden="true"
              className="h-5 w-5 shrink-0 text-secondary group-hover:text-ember transition-colors"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.6"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="M9 6l6 6-6 6" />
            </svg>
          </div>

          <h3 className="font-display text-lg sm:text-xl text-ink leading-tight text-balance mt-1.5">
            {trip.name}
          </h3>
          <p className="text-xs sm:text-sm text-secondary mt-0.5">
            {trip.dateRange}
          </p>

          <div className="mt-auto pt-2 flex items-center gap-2">
            <AvatarStack members={trip.members} max={4} size="sm" />
            <span className="text-xs text-secondary">
              +{Math.max(0, trip.memberCount - trip.members.length)}
            </span>
          </div>
        </div>
      </div>

      {/* Bottom chip strip */}
      <div className="mt-3 grid grid-cols-2 gap-2">
        <div className="flex items-center gap-2 rounded-lg bg-card/60 px-3 py-2">
          <svg viewBox="0 0 24 24" className="h-4 w-4 text-ember shrink-0" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
            <rect x="4" y="6" width="16" height="14" rx="2" />
            <path d="M4 10h16M9 3v4M15 3v4" />
          </svg>
          <div className="min-w-0">
            <p className="text-[11px] uppercase tracking-wider text-secondary leading-none">
              Itinerary
            </p>
            <p className="text-xs text-ink mt-0.5">
              {[8, 6, 4, 5, 3][trip.id.length % 5]} posts
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2 rounded-lg bg-card/60 px-3 py-2">
          <svg viewBox="0 0 24 24" className="h-4 w-4 text-ember shrink-0" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
            <rect x="3" y="6" width="18" height="13" rx="2" />
            <path d="M3 10h18M7 15h4" />
          </svg>
          <div className="min-w-0">
            <p className="text-[11px] uppercase tracking-wider text-secondary leading-none">
              Money
            </p>
            <p className="text-xs text-ink mt-0.5">
              {[3, 2, 4, 1, 0][trip.id.length % 5]} expenses
            </p>
          </div>
        </div>
      </div>
    </Link>
  )
}

function VintageSuitcase({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 120 100"
      aria-hidden="true"
      className={className}
      fill="none"
    >
      <rect
        x="14"
        y="30"
        width="92"
        height="58"
        rx="6"
        fill="#e6d6ba"
        stroke="#a89a82"
        strokeWidth="1.5"
      />
      <rect x="14" y="48" width="92" height="3" fill="#a89a82" opacity="0.4" />
      <rect x="14" y="68" width="92" height="3" fill="#a89a82" opacity="0.4" />
      <rect
        x="48"
        y="22"
        width="24"
        height="10"
        rx="2"
        fill="#e6d6ba"
        stroke="#a89a82"
        strokeWidth="1.5"
      />
      <rect x="55" y="32" width="10" height="3" fill="#5a4f3f" />
      {/* Stamps */}
      <rect
        x="26"
        y="40"
        width="18"
        height="14"
        fill="#d9531e"
        opacity="0.85"
        transform="rotate(-8 35 47)"
      />
      <rect
        x="68"
        y="58"
        width="20"
        height="14"
        fill="#3f7a4d"
        opacity="0.75"
        transform="rotate(6 78 65)"
      />
      <circle
        cx="58"
        cy="62"
        r="8"
        stroke="#a89a82"
        strokeWidth="1"
        strokeDasharray="2 2"
        fill="none"
      />
    </svg>
  )
}

export default function TripsIndexPage() {
  const [showPast, setShowPast] = useState(true)
  const { openMenu } = useCreateFlow()

  const upcoming = trips.slice(0, 3)
  const hasPast = false // demo: no past trips

  return (
    <AppShell unreadCount={3} mobileExtras={null}>
      <div className="max-w-3xl xl:max-w-4xl mx-auto">
        {/* Page header */}
        <header className="flex items-end justify-between gap-3 mb-5 sm:mb-6">
          <div>
            <h1 className="font-display text-3xl sm:text-4xl text-ink">
              Your trips
            </h1>
            <p className="text-sm text-secondary mt-1 hidden sm:block">
              Trips you organize, joined, or were invited to.
            </p>
          </div>
          <button
            type="button"
            onClick={openMenu}
            aria-label="Create"
            className="hidden sm:inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-ember text-paper hover:bg-ember/90 shadow-[0_8px_18px_-8px_rgba(217,83,30,0.55)]"
          >
            <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
              <path d="M12 5v14M5 12h14" />
            </svg>
          </button>
        </header>

        {/* Upcoming */}
        <section aria-labelledby="upcoming-heading" className="mb-8">
          <div className="flex items-baseline justify-between mb-3">
            <h2
              id="upcoming-heading"
              className="text-xs uppercase tracking-[0.16em] text-secondary"
            >
              Upcoming
            </h2>
            <span className="text-xs text-secondary tabular-nums">
              {upcoming.length}
            </span>
          </div>
          <ul className="grid grid-cols-1 lg:grid-cols-2 gap-3 sm:gap-4">
            {upcoming.map((t) => (
              <li key={t.id}>
                <TripRow trip={t} />
              </li>
            ))}
          </ul>
        </section>

        {/* Past trips */}
        <section aria-labelledby="past-heading">
          <button
            type="button"
            onClick={() => setShowPast((s) => !s)}
            aria-expanded={showPast}
            className="flex w-full items-center justify-between rounded-lg px-1 py-2 text-left hover:bg-card/40"
          >
            <h2
              id="past-heading"
              className="text-xs uppercase tracking-[0.16em] text-secondary"
            >
              Past trips
            </h2>
            <svg
              viewBox="0 0 24 24"
              aria-hidden="true"
              className={cn(
                "h-4 w-4 text-secondary transition-transform",
                showPast && "rotate-180",
              )}
              fill="none"
              stroke="currentColor"
              strokeWidth="1.8"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="M6 9l6 6 6-6" />
            </svg>
          </button>
          {showPast ? (
            !hasPast ? (
              <div className="mt-3 rounded-xl border border-hairline bg-paper p-5 sm:p-6 flex items-center gap-4 sm:gap-5">
                <VintageSuitcase className="h-20 w-24 sm:h-24 sm:w-28 shrink-0" />
                <div className="min-w-0 flex-1">
                  <p className="font-display text-lg text-ink">
                    No more trips (yet)
                  </p>
                  <p className="text-sm text-secondary mt-1">
                    Create a trip to start planning and sharing with friends.
                  </p>
                  <button
                    type="button"
                    onClick={openMenu}
                    className="mt-3 inline-flex items-center gap-1.5 rounded-md bg-ember px-3.5 py-2 text-sm font-medium text-paper hover:bg-ember/90"
                  >
                    <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
                      <path d="M12 5v14M5 12h14" />
                    </svg>
                    Create a trip
                  </button>
                </div>
              </div>
            ) : null
          ) : null}
        </section>
      </div>
    </AppShell>
  )
}
