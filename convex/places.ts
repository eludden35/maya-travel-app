import { v } from "convex/values";

import { internal } from "./_generated/api";
import { action, env, internalMutation } from "./_generated/server";
import { profileOf } from "./lib/auth";
import { placeArea, placeKind, readPlaces, searchKey, type Place } from "./lib/places";
import { consumeRateLimit } from "./lib/rateLimit";
import { charLength, hasControlChars, trimLine } from "./lib/text";
import { callerOf } from "./plan";

/**
 * Finding a real place for a trip (ADR 0009). As the organizer types, the
 * app asks here and this asks Geoapify, so the key stays on the server.
 *
 * Each place found is kept in `geoPlaces`, and a trip is saved with that
 * row's id. The browser never sends a name or a position, so a trip can only
 * be somewhere this search found.
 */

const GEOAPIFY = "https://api.geoapify.com/v1/geocode";
/**
 * Both are asked every time. The first copes with half-typed words and typos
 * but has never heard of Bali; the second knows islands and landmarks but
 * only by their whole name.
 */
const SEARCHES = ["autocomplete", "search"];
const TIMEOUT_MS = 6_000;
const QUERY_MIN = 2;
const QUERY_MAX = 80;
/** More than are shown, because streets and buildings are dropped. */
const ASKED = 20;
const KEPT_MS = 30 * 86_400_000;
/** "Nothing found", or only half an answer, is worth asking again sooner. */
const EMPTY_KEPT_MS = 86_400_000;

const foundPlace = v.object({
  id: v.string(),
  label: v.string(),
  kind: placeKind,
  lat: v.number(),
  lng: v.number(),
  area: v.union(placeArea, v.null()),
});
type FoundPlace = (typeof foundPlace)["type"];
type SearchResult = { status: string; places: FoundPlace[] };

/** Statuses: ok (maybe with no places), unauthorized, invalid_query, rate_limited, not_set_up, unavailable. */
export const search = action({
  args: { text: v.string() },
  returns: v.object({ status: v.string(), places: v.array(foundPlace) }),
  handler: async (ctx, args): Promise<SearchResult> => {
    const fail = (status: string) => ({ status, places: [] });
    const userId = await callerOf(ctx);
    if (userId === null) return fail("unauthorized");
    const query = trimLine(args.text).toLowerCase().replace(/\s+/g, " ");
    const length = charLength(query);
    if (length < QUERY_MIN || length > QUERY_MAX || hasControlChars(query)) return fail("invalid_query");
    const key = env.GEOAPIFY_API_KEY;
    const known: SearchResult | null = await ctx.runMutation(internal.places.begin, {
      userId,
      query: searchKey(query),
      canAsk: Boolean(key),
    });
    if (known !== null) return known;

    const ask = async (path: string): Promise<unknown> => {
      try {
        const url = new URL(`${env.GEOAPIFY_URL ?? GEOAPIFY}/${path}`);
        url.search = new URLSearchParams({
          text: query,
          format: "json",
          lang: "en",
          limit: String(ASKED),
          apiKey: key!,
        }).toString();
        const response = await fetch(url, { signal: AbortSignal.timeout(TIMEOUT_MS) });
        if (response.ok) return await response.json();
        console.error("places.search: the provider answered", path, response.status);
      } catch (error) {
        // The name only: a message can carry the address, and the key is in it.
        console.error("places.search failed", path, error instanceof Error ? error.name : "unknown");
      }
      return null;
    };
    const replies = (await Promise.all(SEARCHES.map(ask))).filter((reply) => reply !== null);
    if (replies.length === 0) return fail("unavailable");
    return {
      status: "ok",
      places: await ctx.runMutation(internal.places.remember, {
        query: searchKey(query),
        places: readPlaces(replies, query),
        whole: replies.length === SEARCHES.length,
      }),
    };
  },
});

/** An answer already known, a refusal, or `null`: go and ask (and the caller has been charged for it). */
export const begin = internalMutation({
  args: { userId: v.id("users"), query: v.string(), canAsk: v.boolean() },
  returns: v.union(v.null(), v.object({ status: v.string(), places: v.array(foundPlace) })),
  handler: async (ctx, { userId, query, canAsk }) => {
    const fail = (status: string) => ({ status, places: [] });
    if ((await profileOf(ctx, userId)) === null) return fail("unauthorized");
    const known = await ctx.db
      .query("geoSearches")
      .withIndex("by_query", (q) => q.eq("query", query))
      .first();
    if (known !== null) {
      if (known.expiresAt > Date.now()) {
        const rows = await Promise.all(known.placeIds.map((id) => ctx.db.get(id)));
        return { status: "ok", places: rows.flatMap((row) => (row ? [{ ...shown(row), id: row._id as string }] : [])) };
      }
      await ctx.db.delete(known._id);
    }
    if (!canAsk) return fail("not_set_up");
    // Not `||`: both counters are charged every time.
    const waits = [
      await consumeRateLimit(ctx, userId, "place_search"),
      await consumeRateLimit(ctx, userId, "place_search_daily"),
    ];
    return waits.some((wait) => wait > 0) ? fail("rate_limited") : null;
  },
});

const shown = (place: Pick<Place, "label" | "kind" | "lat" | "lng"> & { area?: Place["area"] }) => ({
  label: place.label,
  kind: place.kind,
  lat: place.lat,
  lng: place.lng,
  area: place.area ?? null,
});

/** Keep what a search found and give each place its id. A place already kept is never changed. */
export const remember = internalMutation({
  args: {
    query: v.string(),
    places: v.array(
      v.object({
        label: v.string(),
        name: v.string(),
        country: v.union(v.string(), v.null()),
        kind: placeKind,
        lat: v.number(),
        lng: v.number(),
        area: v.union(placeArea, v.null()),
      }),
    ),
    /** False when one of the searches didn't answer. */
    whole: v.boolean(),
  },
  returns: v.array(foundPlace),
  handler: async (ctx, { query, places, whole }) => {
    const found = [];
    const placeIds = [];
    for (const place of places) {
      const key = `${place.kind}:${place.lat.toFixed(4)},${place.lng.toFixed(4)}:${place.label}`;
      const row = await ctx.db
        .query("geoPlaces")
        .withIndex("by_key", (q) => q.eq("key", key))
        .first();
      const id =
        row?._id ??
        (await ctx.db.insert("geoPlaces", {
          ...place,
          key,
          country: place.country ?? undefined,
          area: place.area ?? undefined,
        }));
      placeIds.push(id);
      found.push({ ...shown(row ?? place), id: id as string });
    }
    await ctx.db.insert("geoSearches", {
      query,
      placeIds,
      expiresAt: Date.now() + (whole && places.length > 0 ? KEPT_MS : EMPTY_KEPT_MS),
    });
    return found;
  },
});

/** Forget what people typed once the answer is out of date. */
export const sweepSearches = internalMutation({
  args: {},
  returns: v.number(),
  handler: async (ctx) => {
    const stale = await ctx.db
      .query("geoSearches")
      .withIndex("by_expiry", (q) => q.lt("expiresAt", Date.now()))
      .take(500);
    for (const row of stale) await ctx.db.delete(row._id);
    return stale.length;
  },
});
