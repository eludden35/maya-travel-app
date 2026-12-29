import Link from "next/link"
import type { Trip } from "@/lib/jettison-data"
import { AvatarStack } from "./avatar-stack"
import { MapPinIcon } from "./icons"
import { PublicTripStamp } from "./jtsn-stamp"

type Pin = {
  trip: Trip
  // Position as percent of map area
  top: string
  left: string
  // Where the card floats relative to pin
  card?: { top: string; left: string }
  // Optional "Anyone can request to join" stamp
  stamp?: { top: string; left: string }
}

type Props = {
  pins: Pin[]
  /** When rendered in the mobile/tablet stacked layout, use a shorter height. */
  mobile?: boolean
}

// Stylized warm-paper "map" — decorative SVG illustration in the Jettison palette.
// Departs from raw Mapbox/MapLibre intentionally for the demo so the screen can
// render without a tile API key while preserving the brand-locked map style.
export function ExploreMap({ pins, mobile = false }: Props) {
  return (
    <div
      className={
        "relative w-full overflow-hidden rounded-xl border border-hairline bg-map " +
        (mobile
          ? "h-[440px] sm:h-[520px] md:h-[600px]"
          : "h-[640px] xl:h-[820px] 2xl:h-[900px]")
      }
    >
      {/* Layered map illustration */}
      <svg
        viewBox="0 0 800 1100"
        className="block w-full h-full"
        role="img"
        aria-label="Warm-paper map of California, Arizona, and Baja California with public trip pins."
        preserveAspectRatio="xMidYMid slice"
      >
        <defs>
          <pattern
            id="paperGrain"
            x="0"
            y="0"
            width="14"
            height="14"
            patternUnits="userSpaceOnUse"
          >
            <circle cx="2" cy="3" r="0.6" fill="#bca787" opacity="0.18" />
            <circle cx="9" cy="9" r="0.5" fill="#bca787" opacity="0.14" />
          </pattern>
          <linearGradient id="oceanFade" x1="0" x2="1">
            <stop offset="0" stopColor="#c9d8df" stopOpacity="0.75" />
            <stop offset="1" stopColor="#c9d8df" stopOpacity="0.25" />
          </linearGradient>
        </defs>

        {/* Paper base */}
        <rect width="800" height="1100" fill="#ede1c8" />
        <rect width="800" height="1100" fill="url(#paperGrain)" />

        {/* Pacific Ocean — left strip with watercolor coast */}
        <path
          d="M0 0 L 0 1100 L 220 1100
             C 230 1020 180 920 200 820
             C 220 720 260 660 240 560
             C 220 480 280 400 240 320
             C 200 240 240 160 200 80
             L 220 0 Z"
          fill="url(#oceanFade)"
        />

        {/* Coastline ink stroke */}
        <path
          d="M220 0
             C 230 80 200 160 240 240
             C 280 320 220 400 250 480
             C 280 560 250 660 240 740
             C 220 820 270 920 230 1100"
          stroke="#A89A82"
          strokeWidth="1.2"
          fill="none"
          strokeLinecap="round"
        />

        {/* Region label: CALIFORNIA */}
        <text
          x="540"
          y="220"
          fontFamily="var(--font-fraunces, serif)"
          fontSize="34"
          fill="#A89A82"
          letterSpacing="6"
          textAnchor="middle"
        >
          CALIFORNIA
        </text>

        {/* ARIZONA */}
        <text
          x="660"
          y="500"
          fontFamily="var(--font-fraunces, serif)"
          fontSize="30"
          fill="#A89A82"
          letterSpacing="6"
          textAnchor="middle"
        >
          ARIZONA
        </text>

        {/* BAJA CALIFORNIA */}
        <text
          x="430"
          y="940"
          fontFamily="var(--font-fraunces, serif)"
          fontSize="22"
          fill="#A89A82"
          letterSpacing="5"
          textAnchor="middle"
        >
          BAJA
        </text>
        <text
          x="430"
          y="970"
          fontFamily="var(--font-fraunces, serif)"
          fontSize="22"
          fill="#A89A82"
          letterSpacing="5"
          textAnchor="middle"
        >
          CALIFORNIA
        </text>

        {/* Sparse terrain — pines (north) */}
        <g fill="#bca787" opacity="0.85">
          {[
            [340, 80],
            [440, 140],
            [380, 220],
            [620, 100],
            [560, 280],
            [720, 220],
          ].map(([x, y], i) => (
            <g key={`pine-${i}`} transform={`translate(${x},${y})`}>
              <path d="M0 -10 L 8 6 L 4 6 L 10 14 L -10 14 L -4 6 L -8 6 Z" />
              <rect x="-1.5" y="14" width="3" height="4" />
            </g>
          ))}
        </g>

        {/* Cacti (south) */}
        <g fill="#bca787" opacity="0.85">
          {[
            [560, 760],
            [640, 820],
            [520, 880],
            [700, 920],
            [460, 1000],
            [600, 1020],
          ].map(([x, y], i) => (
            <g key={`cactus-${i}`} transform={`translate(${x},${y})`}>
              <rect x="-2" y="-12" width="4" height="22" rx="2" />
              <rect x="-9" y="-6" width="3" height="10" rx="1.5" />
              <path d="M -9 -6 L -9 -10 A 3 3 0 0 1 -3 -10" fill="none" stroke="#bca787" strokeWidth="3" strokeLinecap="round" />
              <rect x="6" y="-2" width="3" height="8" rx="1.5" />
              <path d="M 9 -2 L 9 -6 A 3 3 0 0 0 3 -6" fill="none" stroke="#bca787" strokeWidth="3" strokeLinecap="round" />
            </g>
          ))}
        </g>

        {/* Compass rose */}
        <g transform="translate(700,80)" fill="#A89A82" opacity="0.5">
          <circle r="22" fill="none" stroke="#A89A82" strokeWidth="1" strokeDasharray="2 3" />
          <path d="M0 -16 L 4 0 L 0 16 L -4 0 Z" />
          <text
            y="-26"
            textAnchor="middle"
            fontFamily="var(--font-inter, sans-serif)"
            fontSize="9"
            fill="#A89A82"
            letterSpacing="2"
          >
            N
          </text>
        </g>
      </svg>

      {/* Map controls — top right */}
      <div className="absolute top-4 right-4 flex flex-col gap-1 rounded-lg bg-paper/95 ring-1 ring-hairline overflow-hidden">
        <button
          type="button"
          aria-label="Zoom in"
          className="h-9 w-9 inline-flex items-center justify-center text-ink hover:bg-card"
        >
          <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
            <path d="M12 5v14M5 12h14" />
          </svg>
        </button>
        <div className="h-px bg-hairline" />
        <button
          type="button"
          aria-label="Zoom out"
          className="h-9 w-9 inline-flex items-center justify-center text-ink hover:bg-card"
        >
          <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
            <path d="M5 12h14" />
          </svg>
        </button>
        <div className="h-px bg-hairline" />
        <button
          type="button"
          aria-label="Locate me"
          className="h-9 w-9 inline-flex items-center justify-center text-ink hover:bg-card"
        >
          <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
            <circle cx="12" cy="12" r="3" />
            <path d="M12 2v3M12 19v3M2 12h3M19 12h3" />
          </svg>
        </button>
      </div>

      {/* Pins + floating trip postcards */}
      {pins.map(({ trip, top, left, card, stamp }) => (
        <div key={trip.id}>
          {/* Pin */}
          <span
            className="absolute -translate-x-1/2 -translate-y-full"
            style={{ top, left }}
            aria-hidden="true"
          >
            <MapPinIcon className="h-7 w-7 text-ember drop-shadow-[0_2px_2px_rgba(122,95,60,0.35)]" />
          </span>

          {/* Floating trip card */}
          {card ? (
            <Link
              href={`/trips/${trip.slug}`}
              className="absolute block w-[230px] rounded-lg bg-paper border border-hairline shadow-[0_10px_28px_-12px_rgba(122,95,60,0.35)] overflow-hidden hover:-translate-y-0.5 transition-transform"
              style={{ top: card.top, left: card.left }}
            >
              <div className="relative">
                <div className="aspect-[4/3] overflow-hidden bg-card">
                  <img
                    src={trip.cover || "/placeholder.svg"}
                    alt={trip.coverAlt}
                    className="h-full w-full object-cover"
                  />
                </div>
                <PublicTripStamp className="absolute top-2 right-2 h-12 w-12 opacity-80 -rotate-6" />
              </div>
              <div className="p-3">
                <h3 className="font-display text-base leading-tight text-ink">
                  {trip.name}
                </h3>
                <p className="text-xs text-secondary mt-0.5">
                  {trip.dateRange}
                </p>
                <div className="mt-2 flex items-center justify-between">
                  <AvatarStack members={trip.members} max={3} size="sm" />
                  <span className="text-[11px] text-secondary">
                    +{Math.max(trip.memberCount - 3, 0)}
                  </span>
                </div>
              </div>
            </Link>
          ) : null}

          {/* Optional standalone stamp */}
          {stamp ? (
            <div
              className="absolute h-20 w-20 rounded-full ring-1 ring-stamp/60 bg-paper/80 flex items-center justify-center text-stamp text-[10px] uppercase tracking-widest text-center leading-tight rotate-[-8deg]"
              style={{ top: stamp.top, left: stamp.left }}
              aria-hidden="true"
            >
              <span className="px-2">
                Anyone can
                <br />
                request
                <br />
                to join
              </span>
            </div>
          ) : null}
        </div>
      ))}
    </div>
  )
}
