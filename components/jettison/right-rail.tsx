import Link from "next/link"
import { members, trips } from "@/lib/jettison-data"
import { TripPostcard } from "./trip-postcard"
import { JtsnPostmark } from "./jtsn-stamp"

export function ProfileSummary() {
  const me = members.maya
  return (
    <section
      aria-labelledby="profile-summary"
      className="rounded-xl border border-hairline bg-paper p-4"
    >
      <h2 id="profile-summary" className="sr-only">
        Your profile
      </h2>
      <Link href={`/profile/${me.handle}`} className="block group">
        <div className="flex items-center gap-3">
          <img
            src={me.avatar || "/placeholder.svg"}
            alt=""
            className="h-12 w-12 rounded-full object-cover"
          />
          <div className="min-w-0">
            <p className="font-medium text-ink truncate group-hover:text-ember transition-colors">
              {me.name}
            </p>
            <p className="text-xs text-secondary truncate">@{me.handle}</p>
          </div>
        </div>

        <dl className="mt-4 grid grid-cols-3 gap-2 text-center">
          <div>
            <dt className="text-[11px] uppercase tracking-wider text-secondary">
              Trips
            </dt>
            <dd className="font-display text-lg text-ink">18</dd>
          </div>
          <div>
            <dt className="text-[11px] uppercase tracking-wider text-secondary">
              Followers
            </dt>
            <dd className="font-display text-lg text-ink">132</dd>
          </div>
          <div>
            <dt className="text-[11px] uppercase tracking-wider text-secondary">
              Following
            </dt>
            <dd className="font-display text-lg text-ink">98</dd>
          </div>
        </dl>
      </Link>
    </section>
  )
}

export function NotificationsPreview() {
  const items = [
    {
      who: members.alex,
      verb: "followed you on Jettison.",
      when: "2m",
      kind: "follow" as const,
    },
    {
      who: members.jamie,
      verb: "commented on your postcard.",
      when: "1h",
      kind: "comment" as const,
    },
    {
      who: members.leah,
      verb: "reacted to your postcard.",
      when: "2h",
      kind: "reaction" as const,
    },
    {
      who: members.alex,
      verb: "You received a payment from Alex Kim.",
      when: "Yesterday",
      kind: "payment" as const,
    },
  ]

  return (
    <section
      aria-labelledby="notif-preview"
      className="rounded-xl border border-hairline bg-paper p-4"
    >
      <header className="flex items-center justify-between mb-3">
        <h2
          id="notif-preview"
          className="text-sm font-medium text-ink"
        >
          Notifications
        </h2>
        <Link
          href="/notifications"
          className="text-xs text-ember hover:underline"
        >
          View all
        </Link>
      </header>
      <ul className="flex flex-col gap-3">
        {items.map((n, i) => (
          <li key={i} className="flex items-start gap-3">
            <img
              src={n.who.avatar || "/placeholder.svg"}
              alt=""
              className="h-8 w-8 rounded-full object-cover shrink-0"
            />
            <div className="min-w-0 flex-1">
              <p className="text-sm text-body leading-snug">
                {n.kind === "payment" ? null : (
                  <span className="font-medium text-ink">
                    {n.who.name}{" "}
                  </span>
                )}
                <span>{n.verb}</span>
              </p>
              <p className="text-[11px] text-secondary mt-0.5">{n.when}</p>
            </div>
            <NotifGlyph kind={n.kind} />
          </li>
        ))}
      </ul>
    </section>
  )
}

function NotifGlyph({
  kind,
}: {
  kind: "follow" | "comment" | "reaction" | "payment"
}) {
  if (kind === "follow") {
    return (
      <svg
        aria-hidden="true"
        viewBox="0 0 24 24"
        className="h-5 w-5 text-ember shrink-0"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path d="M5 3v18" />
        <path d="M5 4h11.5l-3 3.5 3 3.5H5" fill="currentColor" />
      </svg>
    )
  }
  if (kind === "comment") {
    return (
      <svg
        aria-hidden="true"
        viewBox="0 0 24 24"
        className="h-5 w-5 text-secondary shrink-0"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path d="M4 5h16v11H8l-4 4z" />
      </svg>
    )
  }
  if (kind === "reaction") {
    return (
      <svg
        aria-hidden="true"
        viewBox="0 0 24 24"
        className="h-5 w-5 text-ember shrink-0"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <circle cx="12" cy="12" r="3" />
        <path d="M12 4v2M12 18v2M4 12h2M18 12h2M6 6l1.4 1.4M16.6 16.6L18 18M6 18l1.4-1.4M16.6 7.4L18 6" />
      </svg>
    )
  }
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      className="h-5 w-5 text-success shrink-0"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <rect x="3" y="6" width="18" height="13" rx="2" />
      <path d="M3 10h18" />
    </svg>
  )
}

export function UpcomingTrips() {
  const list = [trips[2], trips[1], trips[4]]
  return (
    <section
      aria-labelledby="upcoming-trips"
      className="rounded-xl border border-hairline bg-paper p-4"
    >
      <header className="flex items-center justify-between mb-3">
        <h2 id="upcoming-trips" className="text-sm font-medium text-ink">
          Upcoming trips
        </h2>
        <Link href="/trips" className="text-xs text-ember hover:underline">
          View all
        </Link>
      </header>
      <ul className="flex flex-col gap-3">
        {list.map((t) => (
          <li key={t.id}>
            <TripPostcard trip={t} variant="compact" />
          </li>
        ))}
      </ul>
    </section>
  )
}

export function MakeUnforgettableCard() {
  return (
    <section className="relative rounded-xl border border-hairline card-grain p-5 overflow-hidden">
      <JtsnPostmark
        size={72}
        className="absolute -right-2 -top-2 opacity-40 -rotate-12"
      />
      <h2 className="font-display text-xl text-ink text-balance leading-tight">
        Make every trip unforgettable.
      </h2>
      <p className="mt-2 text-sm text-secondary">
        Create your own and travel with your crew.
      </p>
    </section>
  )
}
