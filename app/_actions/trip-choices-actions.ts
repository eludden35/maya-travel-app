"use server";

import { DataAccessError } from "@/lib/errors";
import { formatTripDates } from "@/lib/trip-dates";
import { listTripsForViewer } from "@/lib/trips";

export type TripChoice = { id: string; name: string; dates: string; coverUrl: string | null };

/**
 * The caller's own trips for the Create menu's "which trip?" step, newest
 * first. Convex answers for the signed-in user only; signed out it's empty.
 * `null` means the read failed.
 */
export async function listMyTripsAction(): Promise<TripChoice[] | null> {
  try {
    const trips = await listTripsForViewer("", { limit: 100 });
    return trips.map((trip) => ({
      id: trip.id,
      name: trip.name,
      dates: formatTripDates(trip.start_date, trip.end_date),
      coverUrl: trip.cover_url,
    }));
  } catch (error) {
    if (!(error instanceof DataAccessError)) throw error;
    console.error(error);
    return null;
  }
}
