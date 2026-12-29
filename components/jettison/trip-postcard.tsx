import Link from "next/link"
import type { Trip } from "@/lib/jettison-data"
import { AvatarStack } from "./avatar-stack"
import { MapPinIcon } from "./icons"
import { PublicTripStamp } from "./jtsn-stamp"
import { cn } from "@/lib/utils"

type Variant = "feed" | "explore" | "list" | "compact"

type Props = {
  trip: Trip
  variant?: Variant
  className?: string
}

// Postcard motif — image-dominant, Fraunces caption, stamp-style label,
// asymmetric corner treatment to feel mailed rather than rendered.
export function TripPostcard({ trip, variant = "feed", className }: Props) {
  const isPublic = trip.visibility === "public"

  if (variant === "compact") {
    return (
      <Link
        href={`/trips/${trip.slug}`}
        className="flex items-center gap-3 rounded-md p-2 -mx-2 hover:bg-card/60 transition-colors"
      >
        <div className="relative h-12 w-12 shrink-0 overflow-hidden rounded-md bg-card">
          <img
            src={trip.cover || "/placeholder.svg"}
            alt=""
            className="h-full w-full object-cover"
          />
        </div>
        <div className="min-w-0 flex-1">
          <p className="font-display text-[15px] leading-tight text-ink truncate">
            {trip.name}
          </p>
          <p className="text-xs text-secondary">{trip.dateRange}</p>
        </div>
        <span className="text-xs text-secondary tabular-nums">
          {trip.memberCount}
        </span>
      </Link>
    )
  }

  return (
    <article
      className={cn(
        "relative rounded-xl bg-paper border border-hairline shadow-[0_1px_0_rgba(122,95,60,0.05),0_8px_24px_-12px_rgba(122,95,60,0.18)] overflow-hidden",
        className,
      )}
    >
      <div className="relative">
        <div className="aspect-[4/3] overflow-hidden bg-card">
          <img
            src={trip.cover || "/placeholder.svg"}
            alt={trip.coverAlt}
            className="h-full w-full object-cover"
          />
        </div>

        {/* Postage-stamp label, top-left */}
        <div className="absolute top-3 left-3 rounded-sm bg-paper/95 px-2 py-1.5 ring-1 ring-hairline">
          <p className="font-display text-[10px] leading-[1.05] tracking-wider text-ember whitespace-pre-line text-center">
            {trip.stamp.code}
          </p>
        </div>

        {/* Public-trip stamp, top-right */}
        {isPublic ? (
          <PublicTripStamp className="absolute top-3 right-3 h-14 w-14 opacity-80 -rotate-6" />
        ) : null}
      </div>

      <div className="px-4 pt-4 pb-4">
        <h3 className="font-display text-xl leading-tight text-ink text-balance">
          {trip.name}
        </h3>
        <p className="mt-1 text-sm text-secondary">{trip.dateRange}</p>

        <div className="mt-3 flex items-center justify-between gap-3">
          <AvatarStack members={trip.members} max={4} size="sm" />
          <span className="text-xs text-secondary">
            {trip.memberCount} members
          </span>
        </div>

        {variant === "explore" ? (
          <div className="mt-3 flex items-center gap-1.5 text-xs text-secondary">
            <MapPinIcon className="h-3.5 w-3.5 text-ember" />
            <span>{trip.destination}</span>
          </div>
        ) : null}
      </div>
    </article>
  )
}
