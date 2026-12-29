import type { Metadata } from "next";
import Link from "next/link";

import { AppShell } from "@/components/jettison/app-shell";
import { Avatar } from "@/components/jettison/avatar";
import { SearchIcon } from "@/components/jettison/icons";
import { SearchBox } from "@/components/jettison/search-box";
import { StateCard } from "@/components/jettison/state-card";
import { TripRow } from "@/components/jettison/trip-postcard";
import { searchEverything } from "@/lib/explore";
import { requireProfileFor } from "@/lib/profiles";

export const metadata: Metadata = {
  title: "Search · Jettison",
};

/** Your trips, public trips, and people. */
export default async function SearchPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string | string[] }>;
}) {
  const profile = await requireProfileFor("/search");
  const { q } = await searchParams;
  const text = typeof q === "string" ? q.trim().slice(0, 100) : "";
  const { trips, people } = text.length >= 2 ? await searchEverything(text) : { trips: [], people: [] };

  return (
    <AppShell profile={profile}>
      <div className="mx-auto flex max-w-2xl flex-col gap-6">
        <h1 className="font-display text-3xl text-ink">Search</h1>
        <div className="lg:hidden">
          <SearchBox key={text} initial={text} />
        </div>
        {text.length < 2 ? (
          <p className="text-sm text-secondary">Look for a trip, a place or a person. Two letters is enough.</p>
        ) : trips.length === 0 && people.length === 0 ? (
          <StateCard icon={<SearchIcon className="h-8 w-8 text-secondary" />} title={`Nothing for “${text}”.`}>
            Try a shorter word, a city, or someone&apos;s exact handle.
          </StateCard>
        ) : (
          <>
            {people.length > 0 ? (
              <section aria-labelledby="found-people" className="flex flex-col gap-3">
                <h2 id="found-people" className="font-display text-xl text-ink">
                  People
                </h2>
                <ul className="divide-y divide-hairline rounded-xl border border-hairline bg-paper">
                  {people.map((person) => (
                    <li key={person.id}>
                      <Link href={`/profile/${person.handle}`} className="flex min-h-16 items-center gap-3 px-4 py-2 hover:bg-card">
                        <Avatar id={person.id} name={person.display_name} src={person.avatar_url} />
                        <span className="min-w-0">
                          <span className="block truncate font-medium text-ink">{person.display_name}</span>
                          <span className="block truncate text-xs text-secondary">
                            @{person.handle}
                            {person.bio ? ` · ${person.bio}` : null}
                          </span>
                        </span>
                      </Link>
                    </li>
                  ))}
                </ul>
              </section>
            ) : null}
            {trips.length > 0 ? (
              <section aria-labelledby="found-trips" className="flex flex-col gap-3">
                <h2 id="found-trips" className="font-display text-xl text-ink">
                  Trips
                </h2>
                <ul className="flex flex-col gap-3">
                  {trips.map((trip) => (
                    <li key={trip.id}>
                      <TripRow trip={trip} />
                    </li>
                  ))}
                </ul>
              </section>
            ) : null}
          </>
        )}
      </div>
    </AppShell>
  );
}
