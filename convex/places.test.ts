import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";

import { api, internal } from "./_generated/api";
import type { Id } from "./_generated/dataModel";
import { readPlaces } from "./lib/places";
import { addMembers, as, newMember, newPlace, newTest, newUser, type Test } from "./test.setup";

const PARIS_FR = {
  result_type: "city", name: "Paris", city: "Paris", state: "Ile-de-France", country: "France",
  lat: 48.8534, lon: 2.3483, bbox: { lon1: 2.22, lat1: 48.81, lon2: 2.47, lat2: 48.9 },
};
const PARIS_TX = {
  result_type: "city", city: "Paris", county: "Lamar County", state: "Texas", country: "United States",
  lat: 33.6609, lon: -95.5555,
};
const labels = (...results: object[]) => readPlaces([{ results }], "").map((p) => p.label);

describe("reading the provider's reply", () => {
  test("tells namesakes apart, and keeps the box around each", () => {
    const [france, texas] = readPlaces([{ results: [PARIS_FR, PARIS_TX] }], "paris");
    expect(france).toEqual({
      label: "Paris, Ile-de-France, France", name: "Paris", country: "France", kind: "city",
      lat: 48.8534, lng: 2.3483, area: { west: 2.22, south: 48.81, east: 2.47, north: 48.9 },
    });
    expect(texas).toMatchObject({ label: "Paris, Texas, United States", lat: 33.6609, area: null });
  });

  test("two towns of one name in one state get their county; the same place twice is shown once", () => {
    const town = (county: string, lat: number) => ({ ...PARIS_TX, city: "Oak Hill", county, lat });
    expect(labels(town("Ash County", 30), town("Ash County", 30.01), town("Elm County", 33))).toEqual([
      "Oak Hill, Texas, United States",
      "Oak Hill, Elm County, Texas, United States",
    ]);
  });

  test("countries, regions, parks, landmarks and islands; never a street, building, postcode, hotel or shop", () => {
    const at = { lat: 1, lon: 2, country: "Portugal" };
    expect(
      labels(
        { ...at, result_type: "country" },
        { ...at, result_type: "state", state: "Madeira" },
        { ...at, result_type: "suburb", suburb: "Alfama", city: "Lisbon", state: "Lisbon" },
        { ...at, result_type: "amenity", name: "Peneda-Gerês", category: "national_park" },
        { ...at, result_type: "amenity", name: "Belém Tower", city: "Lisbon", category: "tourism.sights.tower", street: "Av. Brasília", housenumber: "1" },
        { ...at, result_type: "unknown", name: "Berlenga" },
      ),
    ).toEqual([
      "Portugal", "Madeira, Portugal", "Alfama, Lisbon, Portugal",
      "Peneda-Gerês, Portugal", "Belém Tower, Lisbon, Portugal", "Berlenga, Portugal",
    ]);
    expect(
      labels(
        { ...at, result_type: "street", name: "Rua Augusta", street: "Rua Augusta" },
        { ...at, result_type: "building", name: "12 Rua Augusta" },
        { ...at, result_type: "postcode", name: "1100-053" },
        { ...at, result_type: "amenity", name: "Hotel", category: "accommodation.hotel" },
        { ...at, result_type: "amenity", name: "Shop", category: "commercial.supermarket" },
        { ...at, result_type: "amenity", name: "No category" },
        { ...at, result_type: "unknown", name: "On a street", street: "Rua Augusta" },
        { ...at, result_type: "unknown", name: "Block", category: "populated_place.city_block" },
        { ...at, result_type: "constructor", name: "Odd" },
      ),
    ).toEqual([]);
  });

  // Taken from Geoapify's real answers, 2026-12-29.
  test("the best known come first, guesses are dropped, and a landmark with no category must be famous", () => {
    const row = (result_type: string, name: string, country: string, importance: number, more: object = {}) => ({
      result_type, [result_type]: name, name, country, lat: importance * 50, lon: importance * 100,
      rank: { importance, confidence: 1 }, ...more,
    });
    const names = (query: string, ...replies: object[][]) =>
      readPlaces(replies.map((results) => ({ results })), query).map((p) => p.label);
    expect(
      names(
        "bali",
        [row("city", "Balikpapan", "Indonesia", 0.54), row("city", "Berlin", "Germany", 0.85, { rank: { importance: 0.85, confidence: 0 } })],
        [row("amenity", "Bali Island", "Indonesia", 0.61, { category: "populated_place" }), row("state", "Bali", "Indonesia", 0.65)],
      ),
    ).toEqual(["Bali, Indonesia", "Bali Island, Indonesia", "Balikpapan, Indonesia"]);
    expect(
      names("brooklyn", [
        row("city", "Brooklyn", "United States", 0.46, { state: "Illinois" }),
        row("suburb", "Brooklyn", "United States", 0.74, { state: "New York", city: "New York" }),
      ]),
    ).toEqual(["Brooklyn, New York, United States", "Brooklyn, Illinois, United States"]);
    expect(names("eiffel tower", [row("amenity", "Eiffel Tower", "France", 0.62), row("amenity", "Eiffel Storage", "France", 0.08)])).toEqual(["Eiffel Tower, France"]);
    // An address isn't a place to go, however famous.
    expect(names("10 downing street", [row("amenity", "10 Downing Street", "United Kingdom", 0.55, { street: "Downing Street", housenumber: "10" })])).toEqual([]);
    expect(names("221b baker street", [row("amenity", "221B Baker Street", "United Kingdom", 0.89, { category: "tourism.attraction", street: "Baker Street", housenumber: "221b" })])).toEqual([]);
    const london = { lat: 51.5, lon: -0.1, state: "England" };
    expect(
      names(
        "london",
        [row("city", "London", "United Kingdom", 0.2, london)],
        [row("city", "Greater London", "United Kingdom", 0.89, london), row("city", "London", "Canada", 0.61, { state: "Ontario" })],
      ),
    ).toEqual(["London, England, United Kingdom", "Greater London, England, United Kingdom", "London, Ontario, Canada"]);
    // Some days the plain "London" isn't in the answer at all.
    expect(
      names("london", [row("city", "London", "Canada", 0.61, { state: "Ontario" }), row("city", "Greater London", "United Kingdom", 0.89, london)]),
    ).toEqual(["Greater London, England, United Kingdom", "London, Ontario, Canada"]);
    // Munich comes with no importance, only popularity.
    expect(
      names("munchen", [
        row("suburb", "München", "Germany", 0, { rank: { popularity: 4, confidence: 1 } }),
        row("city", "Munich", "Germany", 0, { rank: { popularity: 8.1, confidence: 1 } }),
      ]),
    ).toEqual(["Munich, Germany", "München, Germany"]);
  });

  test("survives nonsense, and never makes a label that's too long", () => {
    for (const reply of [null, 7, "x", {}, { results: 3 }, { results: [null, 1, {}] }]) expect(readPlaces([reply], "x")).toEqual([]);
    expect(labels({ ...PARIS_FR, lat: "48" }, { ...PARIS_FR, lat: 91 }, { ...PARIS_FR, lon: NaN })).toEqual([]);
    expect(labels({ ...PARIS_FR, city: "P".repeat(50), state: "S".repeat(50) })).toEqual([`${"P".repeat(50)}, France`]);
    expect(labels({ ...PARIS_FR, city: "P".repeat(200) })[0]).toHaveLength(80);
    // Over the date line a box spans the whole map, so it says nothing.
    expect(readPlaces([{ results: [{ ...PARIS_FR, bbox: { lon1: -180, lat1: 1, lon2: 180, lat2: 2 } }] }], "")[0]!.area).toBeNull();
    expect(readPlaces([{ results: [{ ...PARIS_FR, bbox: { lon1: 1 } }] }], "")[0]!.area).toBeNull();
  });
});

describe("searching", () => {
  const provider = vi.fn<typeof fetch>();
  beforeEach(() => {
    vi.useFakeTimers();
    vi.stubEnv("GEOAPIFY_API_KEY", "test-key");
    provider.mockReset().mockImplementation(async () => Response.json({ results: [PARIS_FR, PARIS_TX] }));
    vi.stubGlobal("fetch", provider);
    vi.spyOn(console, "error").mockImplementation(() => {});
  });
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
    vi.useRealTimers();
  });
  const search = (t: Test, who: Id<"users">, text: string) => as(t, who).action(api.places.search, { text });

  test("only for people with an account here", async () => {
    const t = newTest();
    expect(await t.action(api.places.search, { text: "paris" })).toEqual({ status: "unauthorized", places: [] });
    const guest = await newUser(t, "guest@example.com");
    expect((await search(t, guest, "paris")).status).toBe("unauthorized");
    expect(provider).not.toHaveBeenCalled();
  });

  test("sends only the words typed, and asks once for the same words", async () => {
    const t = newTest();
    const ann = await newMember(t, "ann");
    const sam = await newMember(t, "sam");
    const first = await search(t, ann, "  PARIS ");
    expect(first.places.map((p) => p.label)).toEqual(["Paris, Ile-de-France, France", "Paris, Texas, United States"]);
    const [url, init] = provider.mock.calls[0]!;
    const asked = new URL(String(url));
    expect(asked.origin + asked.pathname).toBe("https://api.geoapify.com/v1/geocode/autocomplete");
    expect(String(provider.mock.calls[1]![0])).toBe(String(url).replace("/autocomplete?", "/search?"));
    expect(Object.fromEntries(asked.searchParams)).toEqual({ text: "paris", format: "json", lang: "en", limit: "20", apiKey: "test-key" });
    expect(Object.keys(init!)).toEqual(["signal"]);
    expect(await search(t, sam, "paris")).toEqual(first);
    expect(provider).toHaveBeenCalledTimes(2);

    // A month on it asks again, and the places keep their ids.
    vi.advanceTimersByTime(31 * 86_400_000);
    expect(await search(t, sam, "paris")).toEqual(first);
    expect(provider).toHaveBeenCalledTimes(4);
    vi.advanceTimersByTime(31 * 86_400_000);
    expect(await t.mutation(internal.places.sweepSearches, {})).toBe(1);
  });

  test("nothing found is an answer; too short or too long isn't asked", async () => {
    const t = newTest();
    const ann = await newMember(t, "ann");
    provider.mockImplementation(async () => Response.json({ results: [] }));
    expect(await search(t, ann, "Lisbonnn")).toEqual({ status: "ok", places: [] });
    for (const text of ["", " p ", "x".repeat(81), "a\u0000b"]) expect((await search(t, ann, text)).status).toBe("invalid_query");
    expect(provider).toHaveBeenCalledTimes(2);
  });

  test("a provider that is down, slow or refusing is not remembered, and the key stays out of the logs", async () => {
    const t = newTest();
    const ann = await newMember(t, "ann");
    const paris = async () => Response.json({ results: [PARIS_FR, PARIS_TX] });
    const broken: (typeof fetch)[] = [
      async () => new Response("no", { status: 429 }),
      async (url) => {
        throw new TypeError(`could not reach ${String(url)}`);
      },
      async () => new Response("<html>"),
    ];
    for (const down of broken) {
      provider.mockImplementation(down);
      expect(await search(t, ann, "paris")).toEqual({ status: "unavailable", places: [] });
    }
    provider.mockImplementation(paris);
    expect(JSON.stringify(vi.mocked(console.error).mock.calls)).not.toContain("test-key");
    expect((await search(t, ann, "paris")).places).toHaveLength(2);

    // One of the two is enough, but that answer is only kept for a day.
    provider.mockImplementationOnce(broken[0]!);
    expect((await search(t, ann, "paris, france")).places).toHaveLength(2);
    provider.mockClear();
    await search(t, ann, "paris, france");
    expect(provider).not.toHaveBeenCalled();
    vi.advanceTimersByTime(2 * 86_400_000);
    await search(t, ann, "paris, france");
    expect(provider).toHaveBeenCalledTimes(2);
  });

  test("without a key it says so, and asks nobody", async () => {
    vi.stubEnv("GEOAPIFY_API_KEY", "");
    const t = newTest();
    const ann = await newMember(t, "ann");
    expect((await search(t, ann, "paris")).status).toBe("not_set_up");
    expect(provider).not.toHaveBeenCalled();
  });

  test("each person has a limit; answers already known don't count", async () => {
    const t = newTest();
    const ann = await newMember(t, "ann");
    const sam = await newMember(t, "sam");
    for (let i = 0; i < 120; i++) await search(t, ann, `place ${i}`);
    expect((await search(t, ann, "one more")).status).toBe("rate_limited");
    expect((await search(t, ann, "place 1")).status).toBe("ok");
    expect((await search(t, sam, "one more")).status).toBe("ok");
    expect(provider).toHaveBeenCalledTimes(242);
  });
});

describe("a trip's place", () => {
  const read = (t: Test, who: Id<"users">, tripId: string) => as(t, who).query(api.trips.get, { tripId });

  test("comes from the server's record of it, and a made-up one is refused", async () => {
    const t = newTest();
    const ann = await newMember(t, "ann");
    const create = (placeId?: string | null) =>
      as(t, ann).mutation(api.trips.create, { name: "A", currency: "USD", ...(placeId === undefined ? {} : { placeId }) });
    const placeId = await newPlace(t, "Porto, Portugal", 41.1, -8.6);
    const { status, tripId } = await create(placeId);
    expect(status).toBe("ok");
    expect(await read(t, ann, tripId!)).toMatchObject({
      destination: "Porto, Portugal",
      place: { lat: 41.1, lng: -8.6, kind: "city", area: null },
    });
    // Free text, another table's id, and a place that's gone.
    const gone = await newPlace(t, "Gone");
    await t.run((ctx) => ctx.db.delete(gone as Id<"geoPlaces">));
    for (const bad of ["Atlantis", "", tripId!, gone]) {
      expect(await create(bad)).toEqual({ status: "invalid_place", tripId: null });
      expect(await as(t, ann).mutation(api.trips.update, { tripId: tripId!, name: "A", placeId: bad })).toBe("invalid_place");
    }
    for (const none of [null, undefined]) {
      expect(await read(t, ann, (await create(none)).tripId!)).toMatchObject({ destination: null, place: null });
    }
  });

  test("editing keeps it, moves it or clears it, and only the organizer can", async () => {
    const t = newTest();
    const [ann, ben, sam] = [await newMember(t, "ann"), await newMember(t, "ben"), await newMember(t, "sam")];
    const placeId = await newPlace(t, "Porto, Portugal", 41.1, -8.6);
    const tripId = (await as(t, ann).mutation(api.trips.create, { name: "A", currency: "USD", placeId })).tripId!;
    await addMembers(t, tripId, ben);
    const update = (who: Id<"users">, more: object) => as(t, who).mutation(api.trips.update, { tripId, name: "B", ...more });
    expect(await update(ben, { placeId: null })).toBe("forbidden");
    expect(await update(sam, { placeId: null })).toBe("not_found");
    expect(await t.mutation(api.trips.update, { tripId, name: "B", placeId: null })).toBe("unauthorized");
    expect(await update(ann, {})).toBe("ok");
    expect(await read(t, ann, tripId)).toMatchObject({ name: "B", destination: "Porto, Portugal", place: { lat: 41.1 } });
    expect(await update(ann, { placeId: await newPlace(t, "Faro, Portugal", 37, -7.9) })).toBe("ok");
    expect(await read(t, ann, tripId)).toMatchObject({ destination: "Faro, Portugal", place: { lat: 37, lng: -7.9 } });
    expect(await update(ann, { placeId: null })).toBe("ok");
    expect(await read(t, ann, tripId)).toMatchObject({ destination: null, place: null });
    const row = await t.run((ctx) => ctx.db.get(tripId as Id<"trips">));
    expect([row!.lat, row!.lng]).toEqual([undefined, undefined]);
  });

  test("a public trip needs one: when it's made, when it goes public, and while it is", async () => {
    const t = newTest();
    const ann = await newMember(t, "ann");
    const make = (more: object) => as(t, ann).mutation(api.trips.create, { name: "A", currency: "USD", ...more });
    expect(await make({ visibility: "public" })).toEqual({ status: "place_required", tripId: null });
    expect((await make({ visibility: "unlisted" })).status).toBe("ok");
    const tripId = (await make({})).tripId!;
    const update = (more: object) => as(t, ann).mutation(api.trips.update, { tripId, name: "A", ...more });
    expect(await update({ visibility: "public" })).toBe("place_required");
    expect(await update({ visibility: "public", placeId: await newPlace(t) })).toBe("ok");
    expect(await update({})).toBe("ok");
    expect(await update({ placeId: null })).toBe("place_required");
    expect(await update({ placeId: null, visibility: "private" })).toBe("ok");
  });

  test("an older trip keeps its typed destination and pin until its organizer picks a place", async () => {
    const t = newTest();
    const ann = await newMember(t, "ann");
    const tripId = (await as(t, ann).mutation(api.trips.create, { name: "A", currency: "USD" })).tripId!;
    await t.run((ctx) => ctx.db.patch(tripId as Id<"trips">, { destination: "somewhere warm", lat: 1, lng: 2 }));
    const update = (more: object) => as(t, ann).mutation(api.trips.update, { tripId, name: "A", ...more });
    expect(await update({})).toBe("ok");
    expect(await read(t, ann, tripId)).toMatchObject({ destination: "somewhere warm", place: null });
    expect(await update({ visibility: "public" })).toBe("place_required");
  });
});
