import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";

import { api } from "./_generated/api";
import type { Id } from "./_generated/dataModel";
import { addMembers, as, newMember, newTest, type Test } from "./test.setup";

const TODAY = "2027-01-01";

async function trip(
  t: Test,
  who: Id<"users">,
  name: string,
  more: {
    visibility?: "private" | "unlisted" | "public";
    startDate?: string;
    endDate?: string;
    vibes?: string[];
    destination?: string;
  } = {},
) {
  return (await as(t, who).mutation(api.trips.create, {
    name,
    currency: "USD",
    visibility: "public",
    ...more,
  })).tripId!;
}

beforeEach(() => {
  // Lookups run only when a test advances the clock, so none leak into the next.
  vi.useFakeTimers();
  vi.stubGlobal("fetch", vi.fn(async () => Response.json([])));
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

const names = async (t: Test, who: Id<"users">, filters: object = {}) =>
  (await as(t, who).query(api.explore.trips, { today: TODAY, ...filters })).map((c) => c.name);

describe("explore", () => {
  test("public trips that aren't over, soonest first, for anyone signed in", async () => {
    const t = newTest();
    const ann = await newMember(t, "ann");
    const sam = await newMember(t, "sam");
    await trip(t, ann, "Someday");
    await trip(t, ann, "Later", { startDate: "2027-05-01", endDate: "2027-05-04" });
    await trip(t, ann, "Soon", { startDate: "2027-02-01", endDate: "2027-02-04" });
    await trip(t, ann, "Under way", { startDate: "2026-12-30", endDate: "2027-01-01" });
    await trip(t, ann, "Over", { startDate: "2026-11-01", endDate: "2026-11-04" });
    await trip(t, ann, "Open start, over", { startDate: "2026-11-01" });
    await trip(t, ann, "Secret", { visibility: "private", endDate: "2027-05-04" });
    await trip(t, ann, "By link", { visibility: "unlisted", endDate: "2027-05-04" });
    expect(await names(t, sam)).toEqual(["Under way", "Soon", "Later", "Someday"]);
    expect(await t.query(api.explore.trips, { today: TODAY })).toEqual([]);
    const [card] = await as(t, sam).query(api.explore.trips, { today: TODAY });
    expect(card).toMatchObject({ faces: [], postCount: null, expenseCount: null, memberCount: 1 });
  });

  test("filters by vibe, days and group size; blocked organizers stay out", async () => {
    const t = newTest();
    const ann = await newMember(t, "ann");
    const sam = await newMember(t, "sam");
    const crowd = await Promise.all(["b", "c", "d", "e"].map((h) => newMember(t, `${h}${h}${h}`)));
    const big = await trip(t, ann, "Big", { startDate: "2027-03-01", endDate: "2027-03-10", vibes: ["Coast"] });
    await addMembers(t, big, ...crowd);
    await trip(t, ann, "Small", { startDate: "2027-04-01", endDate: "2027-04-02", vibes: ["City"] });
    await trip(t, ann, "Undated", { vibes: ["City"] });
    expect(await names(t, sam, { vibe: "City" })).toEqual(["Small", "Undated"]);
    expect(await names(t, sam, { from: "2027-03-10", to: "2027-03-31" })).toEqual(["Big"]);
    expect(await names(t, sam, { size: "medium" })).toEqual(["Big"]);
    expect(await names(t, sam, { size: "small" })).toEqual(["Small", "Undated"]);
    expect(await names(t, sam, { size: "large" })).toEqual([]);
    await as(t, ann).mutation(api.social.block, { profileId: sam });
    expect(await names(t, sam)).toEqual([]);
  });
});

describe("search", () => {
  test("finds your own trips and public ones, never someone else's private trip", async () => {
    const t = newTest();
    const ann = await newMember(t, "ann");
    const sam = await newMember(t, "sam");
    await trip(t, ann, "Lisbon secret", { visibility: "private" });
    await trip(t, ann, "Lisbon by link", { visibility: "unlisted" });
    await trip(t, ann, "Lisbon for all");
    await trip(t, ann, "Tiles and trams", { destination: "Lisbon, Portugal" });
    await trip(t, sam, "My Lisbon plan", { visibility: "private" });
    const find = async (who: Id<"users">, text: string) =>
      (await as(t, who).query(api.explore.search, { text })).trips.map((x) => x.name).sort();
    expect(await find(sam, "lisbon")).toEqual(["Lisbon for all", "My Lisbon plan", "Tiles and trams"]);
    expect(await find(sam, "l")).toEqual([]);
    expect(await t.query(api.explore.search, { text: "lisbon" })).toEqual({ trips: [], people: [] });
  });

  test("finds people by name or handle; hidden ones by exact handle; nobody across a block", async () => {
    const t = newTest();
    const sam = await newMember(t, "sam");
    await newMember(t, "maria");
    await newMember(t, "maria_quiet", { discoverable: false });
    const foe = await newMember(t, "mariana");
    await as(t, foe).mutation(api.social.block, { profileId: sam });
    const find = async (text: string) =>
      (await as(t, sam).query(api.explore.search, { text })).people.map((p) => p.handle).sort();
    expect(await find("mari")).toEqual(["maria"]);
    expect(await find("@maria_quiet")).toEqual(["maria_quiet"]);
    expect(await find("sam")).toEqual([]);
  });
});

describe("asking to join", () => {
  async function setup(t: Test) {
    const ann = await newMember(t, "ann");
    const ben = await newMember(t, "ben");
    const sam = await newMember(t, "sam");
    const tripId = await trip(t, ann, "Kyoto");
    await addMembers(t, tripId, ben);
    return { ann, ben, sam, tripId };
  }
  const ask = (t: Test, who: Id<"users">, tripId: string, note?: string) =>
    as(t, who).mutation(api.joinRequests.ask, { tripId, note });

  test("the organizer alone sees and answers; accepting puts them on the trip and tells them", async () => {
    const t = newTest();
    const { ann, ben, sam, tripId } = await setup(t);
    expect(await ask(t, ben, tripId)).toBe("already_member");
    expect(await ask(t, sam, tripId, "x".repeat(301))).toBe("invalid_note");
    expect(await ask(t, sam, tripId, " I bring snacks ")).toBe("ok");
    expect(await ask(t, sam, tripId)).toBe("already_asked");
    expect(await as(t, sam).query(api.joinRequests.mine, { tripId })).toBe("open");
    expect(await as(t, ben).query(api.joinRequests.list, { tripId })).toEqual([]);
    const [request] = await as(t, ann).query(api.joinRequests.list, { tripId });
    expect(request).toMatchObject({ handle: "sam", note: "I bring snacks" });
    expect((await as(t, ann).query(api.notifications.list, {}))[0]).toMatchObject({ kind: "join_request" });

    const decide = (who: Id<"users">, accept: boolean) =>
      as(t, who).mutation(api.joinRequests.decide, { requestId: request!.id, accept });
    expect(await decide(sam, true)).toBe("not_found");
    expect(await decide(ben, true)).toBe("not_found");
    expect(await decide(ann, true)).toBe("ok");
    expect(await decide(ann, false)).toBe("already_decided");
    expect((await as(t, sam).query(api.trips.members, { tripId })).map((m) => m.handle)).toContain("sam");
    expect((await as(t, sam).query(api.notifications.list, {}))[0]).toMatchObject({
      kind: "join_accepted",
      trip: { name: "Kyoto" },
    });
  });

  test("a decline is quiet, and lasts a week", async () => {
    const t = newTest();
    const { ann, sam, tripId } = await setup(t);
    await ask(t, sam, tripId);
    const [request] = await as(t, ann).query(api.joinRequests.list, { tripId });
    await as(t, ann).mutation(api.joinRequests.decide, { requestId: request!.id, accept: false });
    expect(await as(t, sam).query(api.notifications.list, {})).toEqual([]);
    expect(await ask(t, sam, tripId)).toBe("declined");
    vi.advanceTimersByTime(8 * 86_400_000);
    expect(await as(t, sam).query(api.joinRequests.mine, { tripId })).toBe("none");
    expect(await ask(t, sam, tripId)).toBe("ok");
    expect(await as(t, sam).mutation(api.joinRequests.withdraw, { tripId })).toBe("ok");
    expect(await as(t, ann).query(api.joinRequests.list, { tripId })).toEqual([]);
  });

  test("only public trips take requests, and a block with anyone on it reads as not there", async () => {
    const t = newTest();
    const { ann, ben, sam, tripId } = await setup(t);
    const closed = await trip(t, ann, "Secret", { visibility: "unlisted" });
    expect(await ask(t, sam, closed)).toBe("not_found");
    await ask(t, sam, tripId);
    await as(t, ben).mutation(api.social.block, { profileId: sam });
    const seen = await as(t, ann).query(api.joinRequests.list, { tripId });
    expect(seen).toEqual([]);
    expect(await as(t, sam).query(api.joinRequests.mine, { tripId })).toBe("closed");
    const [row] = await t.run((ctx) => ctx.db.query("joinRequests").collect());
    expect(await as(t, ann).mutation(api.joinRequests.decide, { requestId: row!._id, accept: true })).toBe("not_found");
  });
});

describe("finding a destination on the map", () => {
  const point = async (t: Test, tripId: string) => {
    const doc = await t.run((ctx) => ctx.db.get(tripId as Id<"trips">));
    return [doc!.lat, doc!.lng];
  };

  test("looks each place up once, identifies itself, and keeps to the pace", async () => {
    const at: number[] = [];
    const lookups = vi.fn<typeof fetch>(async () => {
      at.push(Date.now());
      return Response.json([{ lat: "38.7", lon: "-9.1" }]);
    });
    vi.stubGlobal("fetch", lookups);
    const t = newTest();
    const ann = await newMember(t, "ann");
    const first = await trip(t, ann, "A", { destination: "Lisbon, Portugal" });
    const others = [];
    for (const destination of ["Porto", "Faro", "Braga"]) others.push(await trip(t, ann, destination, { destination }));
    for (let i = 0; i < 80; i++) {
      vi.advanceTimersByTime(100);
      await t.finishInProgressScheduledFunctions();
    }
    expect(await point(t, first)).toEqual([38.7, -9.1]);
    for (const tripId of others) expect(await point(t, tripId)).toEqual([38.7, -9.1]);
    expect(lookups).toHaveBeenCalledTimes(4);
    const gaps = at.slice(1).map((time, i) => time - at[i]!);
    expect(Math.min(...gaps)).toBeGreaterThanOrEqual(1000);
    const init = lookups.mock.calls[0]![1]!;
    expect((init.headers as Record<string, string>)["User-Agent"]).toContain("Jettison");

    const again = await trip(t, ann, "B", { destination: " lisbon,  portugal" });
    await t.finishAllScheduledFunctions(vi.runAllTimers);
    expect(await point(t, again)).toEqual([38.7, -9.1]);
    expect(lookups).toHaveBeenCalledTimes(4);
  });

  test("a new destination moves the pin; a failed lookup leaves none and is tried again", async () => {
    const t = newTest();
    const ann = await newMember(t, "ann");
    vi.stubGlobal("fetch", vi.fn(async () => Response.json([{ lat: "1", lon: "2" }])));
    const tripId = await trip(t, ann, "A", { destination: "Here" });
    await t.finishAllScheduledFunctions(vi.runAllTimers);
    expect(await point(t, tripId)).toEqual([1, 2]);
    vi.stubGlobal("fetch", vi.fn(async () => new Response("no", { status: 503 })));
    const move = () =>
      as(t, ann).mutation(api.trips.update, { tripId, name: "A", destination: "There" });
    await move();
    await t.finishAllScheduledFunctions(vi.runAllTimers);
    expect(await point(t, tripId)).toEqual([undefined, undefined]);
    vi.stubGlobal("fetch", vi.fn(async () => Response.json([{ lat: "3", lon: "4" }])));
    vi.advanceTimersByTime(5000);
    await move();
    await t.finishAllScheduledFunctions(vi.runAllTimers);
    expect(await point(t, tripId)).toEqual([3, 4]);
  });
});
