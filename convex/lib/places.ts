import { v } from "convex/values";

import { TRIP_DESTINATION_MAX, charLength, hasControlChars, trimLine } from "./text";

/**
 * Reading a place search answer from Geoapify (ADR 0009). Everything that
 * knows the provider's format is here and in `places.search`, so changing
 * provider means changing those two.
 */

export const placeKind = v.union(
  v.literal("country"),
  v.literal("region"),
  v.literal("city"),
  v.literal("district"),
  v.literal("landmark"),
);
export const placeArea = v.object({ west: v.number(), south: v.number(), east: v.number(), north: v.number() });

export type PlaceKind = (typeof placeKind)["type"];
export type PlaceArea = (typeof placeArea)["type"];
export type Place = {
  /** What a trip shows: "Paris, Texas, United States". */
  label: string;
  name: string;
  country: string | null;
  kind: PlaceKind;
  lat: number;
  lng: number;
  /** The box around it, when the provider gives a usable one. */
  area: PlaceArea | null;
};

/**
 * What an answer is kept under. Change the number when the same words should
 * find different places, so old answers aren't reused.
 */
export const searchKey = (query: string) => `4:${query}`;

const SHOWN = 6;
/** Below this the provider is guessing: it offers Berlin for "bali". */
const SURE = 0.2;
/** How well known a place with no category must be. The Eiffel Tower has none, and scores 0.62. */
const FAMOUS = 0.4;
/** What a name that is exactly the words typed is worth, on the same scale. */
const EXACT = 0.3;

/**
 * What a trip can be to. No streets, buildings or postcodes: a public trip
 * must not be able to say where someone is staying.
 */
const KINDS: Record<string, PlaceKind> = {
  country: "country",
  state: "region",
  county: "region",
  city: "city",
  district: "district",
  suburb: "district",
};
/** Categories that make an `amenity` or `unknown` result somewhere you'd travel to. */
const SIGHTS = [
  "national_park",
  "natural",
  "beach",
  "leisure.park",
  "tourism.attraction",
  "tourism.sights",
  "heritage",
  "entertainment.museum",
  "entertainment.theme_park",
  "entertainment.zoo",
  "populated_place",
  "administrative",
];
const TOO_EXACT = ["populated_place.city_block", "populated_place.allotments"];
const under = (category: string, keys: string[]) =>
  keys.some((key) => category === key || category.startsWith(`${key}.`));

function kindOf(row: Record<string, unknown>): PlaceKind | null {
  const type = text(row.result_type);
  if (type === null) return null;
  if (Object.hasOwn(KINDS, type)) return KINDS[type]!;
  if (type !== "amenity" && type !== "unknown") return null;
  // "10 Downing Street" is an address, however famous or visited it is.
  const [name, street, number] = [row.name, row.street, row.housenumber].map((value) => plain(text(value) ?? ""));
  const onStreet = street !== "" && name!.includes(street!);
  if (onStreet && number !== "" && name!.includes(number!)) return null;
  const category = text(Array.isArray(row.category) ? row.category[0] : row.category);
  if (category !== null) return under(category, SIGHTS) && !under(category, TOO_EXACT) ? "landmark" : null;
  if (type === "amenity") return fameOf(row) >= FAMOUS && !onStreet ? "landmark" : null;
  // Anything on a street isn't an island or the like.
  return type === "unknown" && !row.street && !row.housenumber && !row.postcode ? "landmark" : null;
}

const rankOf = (row: Record<string, unknown>) => (row.rank ?? {}) as Record<string, unknown>;

/** How well known a place is, 0 to 1. Some have only `popularity`, which goes to 10. */
function fameOf(row: Record<string, unknown>): number {
  const { importance, popularity } = rankOf(row);
  if (inRange(importance, 1) && importance > 0) return importance;
  return inRange(popularity, 100) ? Math.min(popularity / 10, 1) : 0;
}

function text(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const line = trimLine(value);
  return line === "" || hasControlChars(line) ? null : line;
}

const inRange = (value: unknown, max: number): value is number =>
  typeof value === "number" && Number.isFinite(value) && Math.abs(value) <= max;

/** `null` for a box that is missing, broken, or (over the date line) most of the world. */
function areaOf(box: unknown): PlaceArea | null {
  if (typeof box !== "object" || box === null) return null;
  const { lon1, lat1, lon2, lat2 } = box as Record<string, unknown>;
  if (!inRange(lon1, 180) || !inRange(lon2, 180) || !inRange(lat1, 90) || !inRange(lat2, 90)) return null;
  const area = {
    west: Math.min(lon1, lon2),
    east: Math.max(lon1, lon2),
    south: Math.min(lat1, lat2),
    north: Math.max(lat1, lat2),
  };
  return area.east - area.west > 170 ? null : area;
}

/** The name, then enough of what it's in to tell it from its namesakes, in one line that fits. */
function labelOf(name: string, within: (string | null)[]): string {
  const parts = [name];
  for (const part of within) {
    if (part !== null && !parts.some((have) => have.toLowerCase() === part.toLowerCase())) parts.push(part);
  }
  // The name and the country matter most, so the middle goes first.
  while (parts.length > 2 && charLength(parts.join(", ")) > TRIP_DESTINATION_MAX) parts.splice(parts.length - 2, 1);
  return Array.from(parts.join(", ")).slice(0, TRIP_DESTINATION_MAX).join("").trim();
}

const plain = (value: string) => value.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();

/** Geoapify always has "Greater London", but a plain "London" in England only sometimes. */
const GREATER = /^(greater|city of) /;

/**
 * The rows worth reading: the best known first, with a boost for the exact
 * name. One place can come twice with very different scores ("London" 0.20,
 * "Greater London" 0.89), so a row is as well known as any longer-named one
 * in the same spot.
 */
function ranked(replies: unknown[], query: string): Record<string, unknown>[] {
  const typed = plain(query);
  const rows = replies
    .flatMap((reply) => {
      const rows = (reply as { results?: unknown } | null)?.results;
      return Array.isArray(rows) ? (rows as unknown[]) : [];
    })
    .filter((row): row is Record<string, unknown> => typeof row === "object" && row !== null)
    .filter((row) => {
      const { confidence } = rankOf(row);
      return typeof confidence !== "number" || confidence >= SURE;
    })
    .map((row) => ({ row, name: plain(text(row.name) ?? ""), fame: fameOf(row) }));
  const near = (a: unknown, b: unknown) => typeof a === "number" && typeof b === "number" && Math.abs(a - b) < 0.2;
  return rows
    .map(({ row, name, fame }) => {
      const same = rows.filter(
        (other) => name !== "" && other.name.includes(name) && near(other.row.lat, row.lat) && near(other.row.lon, row.lon),
      );
      return { row, score: Math.max(fame, ...same.map((other) => other.fame)) + (name.replace(GREATER, "") === typed ? EXACT : 0) };
    })
    .sort((a, b) => b.score - a.score)
    .map(({ row }) => row);
}

/** The places in the provider's replies, best first. It's outside data: anything odd is dropped. */
export function readPlaces(replies: unknown[], query: string): Place[] {
  const places: Place[] = [];
  for (const r of ranked(replies, query)) {
    if (places.length === SHOWN) break;
    const kind = kindOf(r);
    if (kind === null || !inRange(r.lat, 90) || !inRange(r.lon, 180)) continue;
    const [country, state, county, city] = [r.country, r.state, r.county, r.city].map(text);
    // Only a landmark goes by the bare `name`; for the rest it's a fallback.
    const own =
      kind === "country" ? country
      : r.result_type === "state" ? state
      : r.result_type === "county" ? county
      : kind === "city" ? city
      : kind === "district" ? text(r[r.result_type as string])
      : null;
    const name = own ?? text(r.name);
    if (name === null) continue;
    const inCity = kind === "district" || kind === "landmark" ? city! : null;
    const wide = kind === "country" ? [] : [state!, country!];
    let label = labelOf(name, [inCity, ...wide]);
    const [lat, lng] = [r.lat, r.lon];
    const twins = places.filter((p) => p.label === label);
    if (twins.length > 0) {
      // The same place twice, or two towns of one name in one state.
      const near = twins.some((p) => Math.abs(p.lat - lat) < 0.5 && Math.abs(p.lng - lng) < 0.5);
      if (near || !county) continue;
      label = labelOf(name, [inCity, county, ...wide]);
      if (places.some((p) => p.label === label)) continue;
    }
    places.push({ label, name, country: country ?? null, kind, lat, lng, area: areaOf(r.bbox) });
  }
  return places;
}
