import type { Metadata } from "next";
import Link from "next/link";

import { AppShell } from "@/components/jettison/app-shell";
import { DownIcon, PlusIcon } from "@/components/jettison/icons";
import { StateCard, Suitcase } from "@/components/jettison/state-card";
import { TripRow } from "@/components/jettison/trip-postcard";
import { requireProfileFor } from "@/lib/profiles";
import { splitTrips, todayIso } from "@/lib/trip-look";
import { listTripCards, type TripCard } from "@/lib/trips";

export const metadata: Metadata = {
  title: "Your trips · Jettison",
};

const HEADING = "text-sm tracking-[0.12em] text-secondary uppercase";

/** Every trip the viewer is on: upcoming first, then the ones behind them. */
export default async function TripsPage() {
  const profile = await requireProfileFor("/trips");
  const { upcoming, past } = splitTrips(await listTripCards(), todayIso());

  return (
    <AppShell profile={profile}>
      <div className="mx-auto max-w-4xl">
        <header className="mb-6 flex items-end justify-between gap-3">
          <div>
            <h1 className="font-display text-3xl text-ink sm:text-4xl">Your trips</h1>
            <p className="mt-1 text-sm text-secondary">Trips you organize or joined.</p>
          </div>
          <Link
            href="/trips/new"
            className="inline-flex min-h-11 shrink-0 items-center gap-2 rounded-md bg-ember-deep px-4 text-sm font-medium text-paper hover:bg-ember-deep/90"
          >
            <PlusIcon className="h-4 w-4" />
            Plan a trip
          </Link>
        </header>

        <section aria-labelledby="upcoming" className="mb-8">
          <h2 id="upcoming" className={`mb-3 ${HEADING}`}>
            Upcoming <span className="tabular-nums">· {upcoming.length}</span>
          </h2>
          {upcoming.length === 0 ? (
            <StateCard icon={<Suitcase />} title="No trips coming up.">
              Plan one to start sharing the details, and the costs, with friends.
            </StateCard>
          ) : (
            <TripGrid trips={upcoming} />
          )}
        </section>

        {past.length > 0 ? (
          <details open className="group">
            <summary className="mb-3 flex min-h-11 cursor-pointer list-none items-center justify-between [&::-webkit-details-marker]:hidden">
              <h2 className={HEADING}>
                Past trips <span className="tabular-nums">· {past.length}</span>
              </h2>
              <DownIcon className="h-4 w-4 text-secondary transition-transform group-open:rotate-180" />
            </summary>
            <TripGrid trips={past} />
          </details>
        ) : null}
      </div>
    </AppShell>
  );
}

function TripGrid({ trips }: { trips: TripCard[] }) {
  return (
    <ul className="grid grid-cols-1 gap-3 sm:gap-4 xl:grid-cols-2">
      {trips.map((trip) => (
        <li key={trip.id}>
          <TripRow trip={trip} />
        </li>
      ))}
    </ul>
  );
}
