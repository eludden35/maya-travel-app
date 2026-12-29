import Link from "next/link";
import type { ReactNode } from "react";

import { Avatar } from "@/components/jettison/avatar";
import { JtsnPostmark } from "@/components/jettison/jtsn-stamp";
import { TripCover } from "@/components/jettison/trip-cover";
import { formatTripDates } from "@/lib/trip-dates";
import type { TripCard } from "@/lib/trips";
import type { ProfileRow } from "@/lib/profiles";

/** The cards in the side column. */
export function SideCard({
  id,
  title,
  children,
}: {
  id: string;
  title: string;
  children: ReactNode;
}) {
  return (
    <section aria-labelledby={id} className="rounded-xl border border-hairline bg-paper p-4">
      <h2 id={id} className="mb-2 text-sm font-medium text-ink">
        {title}
      </h2>
      {children}
    </section>
  );
}

export function ProfileSummary({
  profile,
  trips,
  counts,
}: {
  profile: ProfileRow;
  trips: number;
  counts: { followers: number; following: number };
}) {
  return (
    <section aria-label="Your profile" className="rounded-xl border border-hairline bg-paper p-4">
      <Link href={`/profile/${profile.handle}`} className="group flex items-center gap-3">
        <Avatar id={profile.id} name={profile.display_name} src={profile.avatar_url} size="lg" />
        <span className="min-w-0">
          <span className="block truncate font-medium text-ink group-hover:text-ember-deep">
            {profile.display_name}
          </span>
          <span className="block truncate text-xs text-secondary">@{profile.handle}</span>
        </span>
      </Link>
      <Stats trips={trips} {...counts} className="mt-4 text-center" />
    </section>
  );
}

export function Stats({
  trips,
  followers,
  following,
  className = "",
}: {
  trips: number;
  followers: number;
  following: number;
  className?: string;
}) {
  return (
    <dl className={`grid grid-cols-3 gap-2 ${className}`}>
      {(
        [
          ["Trips", trips],
          ["Followers", followers],
          ["Following", following],
        ] as const
      ).map(([label, count]) => (
        <div key={label} className="flex flex-col-reverse">
          <dt className="text-xs text-secondary">{label}</dt>
          <dd className="font-display text-xl text-ink">{count.toLocaleString("en-US")}</dd>
        </div>
      ))}
    </dl>
  );
}

/** The viewer's next few trips, one line each. */
export function UpcomingTrips({ trips }: { trips: TripCard[] }) {
  return (
    <SideCard id="upcoming-trips" title="Coming up">
      {trips.length === 0 ? (
        <p className="text-sm text-secondary">Nothing on the calendar yet.</p>
      ) : (
        <ul className="flex flex-col">
          {trips.map((trip) => (
            <li key={trip.id}>
              <Link href={`/trips/${trip.id}`} className="group flex min-h-14 items-center gap-3 py-1.5">
                <span className="h-11 w-14 shrink-0 overflow-hidden rounded-md">
                  <TripCover tripId={trip.id} src={trip.cover_url} />
                </span>
                <span className="min-w-0">
                  <span className="block truncate text-sm font-medium text-ink group-hover:text-ember-deep">
                    {trip.name}
                  </span>
                  <span className="block truncate text-xs text-secondary">
                    {formatTripDates(trip.start_date, trip.end_date)}
                  </span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
      <Link
        href="/trips"
        className="inline-flex min-h-11 items-center text-sm text-ink underline decoration-ember underline-offset-4 hover:text-ember-deep"
      >
        View all trips
      </Link>
    </SideCard>
  );
}

export function TravelCard() {
  return (
    <section className="card-grain relative overflow-hidden rounded-xl border border-hairline p-5">
      <JtsnPostmark size={72} className="absolute -top-2 -right-2 -rotate-12 opacity-40" />
      <h2 className="font-display text-xl leading-tight text-balance text-ink">
        Make every trip unforgettable.
      </h2>
      <p className="mt-2 text-sm text-secondary">Start your own and bring your crew.</p>
    </section>
  );
}
