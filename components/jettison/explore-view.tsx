"use client"

import { useState } from "react"
import Link from "next/link"
import type { Trip } from "@/lib/jettison-data"
import { ExploreMap } from "./explore-map"
import { TripPostcard } from "./trip-postcard"

type Pin = {
  trip: Trip
  top: string
  left: string
  card?: { top: string; left: string }
  stamp?: { top: string; left: string }
}

type Props = {
  pins: Pin[]
  trips: Trip[]
}

// Mobile/tablet: tabbed Map vs List. Desktop (lg+): both side by side.
export function ExploreView({ pins, trips }: Props) {
  const [view, setView] = useState<"map" | "list">("list")

  return (
    <div className="grid gap-5 lg:gap-6 lg:grid-cols-[minmax(0,360px)_minmax(0,1fr)] xl:grid-cols-[minmax(0,400px)_minmax(0,1fr)] 2xl:grid-cols-[minmax(0,460px)_minmax(0,1fr)]">
      {/* Header column (left on desktop) */}
      <section className="flex flex-col gap-5">
        <header>
          <h1 className="font-display text-[28px] sm:text-3xl text-ink">
            Explore
          </h1>
          <p className="mt-1 text-sm text-secondary">
            Discover public trips and join the adventure.
          </p>
        </header>

        {/* Filter stamps + view toggle */}
        <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center">
          <div className="flex gap-2 overflow-x-auto -mx-4 px-4 sm:mx-0 sm:px-0 sm:flex-wrap pb-1 sm:pb-0">
            <FilterStamp
              icon={
                <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M12 3c3 4 5 7 5 11a5 5 0 11-10 0c0-4 2-7 5-11z" />
                </svg>
              }
              label="Vibe"
              meta="All vibes"
            />
            <FilterStamp
              icon={
                <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
                  <rect x="3" y="5" width="18" height="16" rx="2" />
                  <path d="M3 9h18M8 3v4M16 3v4" />
                </svg>
              }
              label="Dates"
              meta="Anytime"
            />
            <FilterStamp
              icon={
                <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
                  <circle cx="9" cy="9" r="3" />
                  <circle cx="17" cy="11" r="2.5" />
                  <path d="M3 19c1-3 3.5-5 6-5s5 2 6 5" />
                  <path d="M14.5 19c.7-2 2-3.5 4-3.5s3.3 1.5 4 3.5" />
                </svg>
              }
              label="Group size"
              meta="Any size"
            />
          </div>

          {/* Mobile / tablet view toggle (controls visibility) */}
          <div className="lg:hidden inline-flex rounded-full border border-hairline overflow-hidden self-start">
            <ToggleButton
              active={view === "map"}
              onClick={() => setView("map")}
              label="Map"
            />
            <ToggleButton
              active={view === "list"}
              onClick={() => setView("list")}
              label="List"
            />
          </div>

          {/* Desktop static toggle for visual continuity */}
          <div className="hidden lg:inline-flex ml-auto rounded-full border border-hairline overflow-hidden">
            <span className="px-4 py-1.5 text-sm font-medium bg-ink text-paper">
              Map
            </span>
            <span className="px-4 py-1.5 text-sm text-body bg-paper">
              List
            </span>
          </div>
        </div>

        {/* Map shows on mobile only when view === "map"; on lg+ it's always in
            the right column, so this block is mobile/tablet only */}
        {view === "map" ? (
          <div className="lg:hidden">
            <ExploreMap pins={pins} mobile />
          </div>
        ) : null}

        {/* List of trip postcards — visible on desktop always; on mobile only
            when view === "list" */}
        <ul
          className={
            (view === "list" ? "flex" : "hidden lg:flex") +
            " flex-col gap-4"
          }
        >
          {trips.map((trip) => (
            <li key={trip.id}>
              <TripPostcard trip={trip} variant="explore" />
            </li>
          ))}
        </ul>

        {/* Empty / nothing-found CTA */}
        <section className="rounded-xl border border-hairline bg-paper p-4">
          <h2 className="font-display text-lg text-ink leading-tight">
            Can&apos;t find the right trip?
          </h2>
          <p className="mt-1 text-sm text-secondary">
            Create your own and invite your crew.
          </p>
          <Link
            href="/trips/new"
            className="mt-3 inline-flex items-center gap-2 rounded-md bg-ember px-4 py-2.5 text-sm font-medium text-paper hover:bg-ember/90 transition-colors min-h-11"
          >
            <svg
              viewBox="0 0 24 24"
              className="h-4 w-4"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <path d="M12 5v14M5 12h14" />
            </svg>
            Create a trip
          </Link>
        </section>
      </section>

      {/* Map column (desktop only) */}
      <section className="hidden lg:block lg:sticky lg:top-20 self-start">
        <ExploreMap pins={pins} />
      </section>
    </div>
  )
}

function ToggleButton({
  active,
  onClick,
  label,
}: {
  active: boolean
  onClick: () => void
  label: string
}) {
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={onClick}
      className={
        active
          ? "px-5 py-2 text-sm font-medium bg-ink text-paper min-h-11"
          : "px-5 py-2 text-sm text-body bg-paper hover:bg-card min-h-11"
      }
    >
      {label}
    </button>
  )
}

function FilterStamp({
  icon,
  label,
  meta,
}: {
  icon: React.ReactNode
  label: string
  meta: string
}) {
  return (
    <button
      type="button"
      className="inline-flex items-center gap-3 rounded-md border border-dashed border-stamp/70 bg-paper px-3 py-2 text-left hover:border-ember transition-colors shrink-0"
    >
      <span className="text-ember">{icon}</span>
      <span className="flex flex-col">
        <span className="text-[11px] uppercase tracking-wider text-secondary">
          {label}
        </span>
        <span className="text-sm text-ink leading-tight whitespace-nowrap">
          {meta}
        </span>
      </span>
    </button>
  )
}
