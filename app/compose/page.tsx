import type { Metadata } from "next";
import Link from "next/link";

import { sendPostcardAction } from "@/app/_actions/posts-actions";
import { PostcardForm } from "@/app/compose/_components/postcard-form";
import { AppShell } from "@/components/jettison/app-shell";
import { ForwardIcon } from "@/components/jettison/icons";
import { PageHeader } from "@/components/jettison/page-header";
import { StateCard, Suitcase } from "@/components/jettison/state-card";
import { TripCover, TripStamp } from "@/components/jettison/trip-cover";
import { listMoments } from "@/lib/moments";
import { requireProfileFor } from "@/lib/profiles";
import { isRecordId } from "@/lib/record-id";
import { formatTripDates } from "@/lib/trip-dates";
import { listTripCards } from "@/lib/trips";

export const metadata: Metadata = {
  title: "Write a postcard · Jettison",
};

/** Share photos from a trip (v0 design). Without `?trip=` it asks which one. */
export default async function ComposePage({
  searchParams,
}: {
  searchParams: Promise<{ trip?: string | string[] }>;
}) {
  const { trip: tripId } = await searchParams;
  const known = typeof tripId === "string" && isRecordId(tripId);
  const profile = await requireProfileFor(known ? `/compose?trip=${tripId}` : "/compose");
  const trips = await listTripCards();
  const trip = known ? trips.find(({ id }) => id === tripId) : undefined;

  return (
    <AppShell profile={profile}>
      <div className="mx-auto max-w-2xl">
        <PageHeader
          title="Write a postcard"
          backHref={trip ? `/trips/${trip.id}?tab=posts` : "/"}
          backLabel={trip ? "Back to the trip" : "Home"}
        />
        {trip ? (
          <>
            <Link
              href={`/trips/${trip.id}`}
              className="group mb-5 flex min-h-14 items-center gap-3 rounded-xl border border-hairline bg-paper px-4 py-3"
            >
              <TripStamp trip={trip} className="shrink-0" />
              <span className="min-w-0">
                <span className="block truncate font-display text-lg leading-tight text-ink group-hover:text-ember-deep">
                  {trip.name}
                </span>
                <span className="block text-xs text-secondary">
                  {formatTripDates(trip.start_date, trip.end_date)}
                </span>
              </span>
            </Link>
            <PostcardForm
              action={sendPostcardAction.bind(null, trip.id)}
              tripIsPublic={trip.visibility === "public"}
              moments={(await listMoments(trip.id)).map(({ id, title }) => ({ id, title }))}
            />
          </>
        ) : trips.length === 0 ? (
          <StateCard
            icon={<Suitcase />}
            title="Postcards come from trips."
            action={
              <Link
                href="/trips/new"
                className="inline-flex min-h-11 items-center rounded-md bg-ember-deep px-5 text-sm font-medium text-paper hover:bg-ember-deep/90"
              >
                Plan a trip
              </Link>
            }
          >
            Plan one or join one first.
          </StateCard>
        ) : (
          <section aria-labelledby="which-trip" className="flex flex-col gap-3">
            <h2 id="which-trip" className="text-secondary">
              Which trip is it from?
            </h2>
            <ul className="divide-y divide-hairline rounded-xl border border-hairline bg-paper">
              {trips.map((choice) => (
                <li key={choice.id}>
                  <Link href={`/compose?trip=${choice.id}`} className="flex min-h-16 items-center gap-3 px-4 py-2 hover:bg-card">
                    <span className="h-11 w-14 shrink-0 overflow-hidden rounded-md">
                      <TripCover tripId={choice.id} src={choice.cover_url} />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-display text-ink">{choice.name}</span>
                      <span className="block text-xs text-secondary">
                        {formatTripDates(choice.start_date, choice.end_date)}
                      </span>
                    </span>
                    <ForwardIcon className="h-4 w-4 shrink-0 text-secondary" />
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        )}
      </div>
    </AppShell>
  );
}
