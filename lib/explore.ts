import "server-only";

import { api } from "@/convex/_generated/api";
import { readQuery } from "@/lib/convex/server";
import { exploreDates, type ExploreFilters } from "@/lib/explore-filters";
import type { TripCard } from "@/lib/trips";

/** Public trips and search, backed by convex/explore.ts. */

export type ExploreTrip = TripCard & { lat: number | null; lng: number | null };

export type FoundPerson = {
  id: string;
  handle: string;
  display_name: string;
  bio: string | null;
  avatar_url: string | null;
};

export async function listExploreTrips(filters: ExploreFilters, today: string): Promise<ExploreTrip[]> {
  return await readQuery(
    api.explore.trips,
    {
      today,
      vibe: filters.vibe ?? undefined,
      size: filters.size ?? undefined,
      ...exploreDates(filters.when, today),
    },
    "listExploreTrips",
  );
}

export async function searchEverything(
  text: string,
): Promise<{ trips: TripCard[]; people: FoundPerson[] }> {
  return await readQuery(api.explore.search, { text }, "searchEverything");
}
