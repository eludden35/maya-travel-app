import type { Metadata } from "next";
import Link from "next/link";

import { ExploreFilterBar } from "@/app/explore/filter-bar";
import { AppShell } from "@/components/jettison/app-shell";
import { ExploreMap } from "@/components/jettison/explore-map";
import { ExploreIcon } from "@/components/jettison/icons";
import { StateCard } from "@/components/jettison/state-card";
import { TripPostcard } from "@/components/jettison/trip-postcard";
import { cx } from "@/lib/cx";
import { listExploreTrips } from "@/lib/explore";
import { exploreHref, readExploreFilters } from "@/lib/explore-filters";
import { requireProfileFor } from "@/lib/profiles";
import { formatTripDates } from "@/lib/trip-dates";
import { todayIso } from "@/lib/trip-look";

export const metadata: Metadata = {
  title: "Explore · Jettison",
};

/**
 * Public trips that aren't over yet (v0 design): a list and a map, side by
 * side on wide screens, one or the other on a phone.
 */
export default async function ExplorePage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const profile = await requireProfileFor("/explore");
  const params = await searchParams;
  const filters = readExploreFilters(params);
  const view = params.view === "map" ? "map" : "list";
  const filtered = Object.values(filters).some((value) => value !== null);
  const trips = await listExploreTrips(filters, todayIso());
  const pins = trips.flatMap((trip) =>
    trip.lat !== null && trip.lng !== null
      ? [
          {
            id: trip.id,
            name: trip.name,
            dates: formatTripDates(trip.start_date, trip.end_date),
            lat: trip.lat,
            lng: trip.lng,
          },
        ]
      : [],
  );

  return (
    <AppShell profile={profile}>
      <div className="grid gap-6 lg:grid-cols-[minmax(0,380px)_minmax(0,1fr)]">
        <div className="flex flex-col gap-5">
          <header>
            <h1 className="font-display text-3xl text-ink">Explore</h1>
            <p className="mt-1 text-sm text-secondary">Public trips you can ask to join.</p>
          </header>
          <ExploreFilterBar filters={filters} view={view} />
          <nav aria-label="View" className="inline-flex self-start overflow-hidden rounded-full border border-hairline lg:hidden">
            {(["list", "map"] as const).map((option) => (
              <Link
                key={option}
                href={exploreHref(filters, option)}
                aria-current={view === option ? "page" : undefined}
                className={cx(
                  "inline-flex min-h-11 items-center px-5 text-sm font-medium",
                  view === option ? "bg-ink text-paper" : "bg-paper text-body hover:bg-card",
                )}
              >
                {option === "list" ? "List" : "Map"}
              </Link>
            ))}
          </nav>

          <section aria-label="Trips" className={cx("flex-col gap-4 lg:flex", view === "list" ? "flex" : "hidden")}>
            <p className="text-sm text-secondary" role="status">
              {trips.length === 1 ? "1 trip" : `${trips.length} trips`}
            </p>
            {trips.length === 0 ? (
              <StateCard icon={<ExploreIcon className="h-8 w-8 text-secondary" />} title={filtered ? "Nothing matches." : "No public trips yet."}>
                {filtered ? (
                  <Link href={exploreHref({ vibe: null, when: null, size: null }, view)} className="text-ink underline underline-offset-4">
                    Clear the filters
                  </Link>
                ) : (
                  "Make one of yours public to be the first."
                )}
              </StateCard>
            ) : (
              <ul className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-1">
                {trips.map((trip) => (
                  <li key={trip.id}>
                    <TripPostcard trip={trip} />
                  </li>
                ))}
              </ul>
            )}
            <StateCard
              title="Can't find the right trip?"
              action={
                <Link
                  href="/trips/new"
                  className="inline-flex min-h-11 items-center rounded-md bg-ember-deep px-4 text-sm font-medium text-paper hover:bg-ember-deep/90"
                >
                  Plan one
                </Link>
              }
            >
              Start your own and invite your crew.
            </StateCard>
          </section>
        </div>
        <div className={cx("lg:block", view === "map" ? "block" : "hidden")}>
          <ExploreMap pins={pins} className="h-[60dvh] lg:sticky lg:top-20 lg:h-[calc(100dvh-7rem)]" />
        </div>
      </div>
    </AppShell>
  );
}
