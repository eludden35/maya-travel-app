import type { PlaceArea, PlaceKind } from "@/convex/lib/places";

/** Places as the browser sees them. Shared by the trip form, its search route and the maps. */

export type MapPlace = { lat: number; lng: number; kind: PlaceKind; area: PlaceArea | null };
export type FoundPlace = MapPlace & { id: string; label: string };
export type PlaceSearch = { status: string; places: FoundPlace[] };

/** How close to look at a place with no known edges. */
export const PLACE_ZOOM: Record<PlaceKind, number> = { country: 4, region: 6, city: 10, district: 12, landmark: 12 };

/** What the form sends when the trip's place wasn't touched, or what's typed isn't from the list. */
export const PLACE_KEPT = "keep";
export const PLACE_UNMATCHED = "unmatched";

/** What to say under the field after a search, or `null` when the list says it. */
export function placeSearchNote(status: string, found: number, query: string): string | null {
  switch (status) {
    case "ok":
      return found > 0 ? null : `No place matches “${query}”. Check the spelling, or try a bigger place nearby.`;
    case "invalid_query":
      return null;
    case "unauthorized":
      return "Your session ended. Sign in again to keep going.";
    case "rate_limited":
      return "That's a lot of searches. Leave the place for later, or try again in a little while.";
    default:
      return "Place search isn't working right now. You can leave this empty and add the place later.";
  }
}
