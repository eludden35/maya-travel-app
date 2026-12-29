import { describe, expect, test } from "vitest";

import { api } from "./_generated/api";
import type { Id } from "./_generated/dataModel";
import { addMembers, as, newMember, newPlace, newTest, type Test } from "./test.setup";

async function setUp() {
  const t = newTest();
  const [ann, ben, dee] = await Promise.all(["ann", "ben", "dee"].map((h) => newMember(t, h)));
  const tripId = (await as(t, ann!).mutation(api.trips.create, { name: "Amalfi", currency: "USD", visibility: "public", placeId: await newPlace(t) })).tripId!;
  await addMembers(t, tripId, ben!);
  return { t, ann: ann!, ben: ben!, dee: dee!, tripId };
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any -- tests reach into the board freely
const flights = async (t: Test, who: Id<"users">, tripId: string): Promise<any> => (await as(t, who).query(api.plan.board, { tripId }))?.flights;
const arrive = { direction: "arrive" as const, own: false, from: "jfk", to: "NAP", date: "2027-06-10", time: "14:05", flightNo: "dl 190" };

describe("flights", () => {
  test("planners suggest where and when to land; members can't, strangers see nothing", async () => {
    const { t, ann, ben, dee, tripId } = await setUp();
    const target = { tripId, airport: "nap", arriveDate: "2027-06-10", arriveFrom: "12:00", arriveTo: "17:00", departDate: "2027-06-17" };
    expect(await as(t, ben).mutation(api.flights.setTarget, target)).toBe("forbidden");
    expect(await as(t, dee).mutation(api.flights.setTarget, target)).toBe("not_found");
    expect(await t.mutation(api.flights.setTarget, target)).toBe("unauthorized");
    expect(await as(t, ann).mutation(api.flights.setTarget, { ...target, airport: "Naples" })).toBe("invalid_airport");
    expect(await as(t, ann).mutation(api.flights.setTarget, { ...target, arriveTo: "09:00" })).toBe("invalid_time");
    expect(await as(t, ann).mutation(api.flights.setTarget, { ...target, departDate: "2027-06-01" })).toBe("invalid_dates");
    expect(await as(t, ann).mutation(api.flights.setTarget, target)).toBe("ok");
    expect((await flights(t, ben, tripId)).target).toEqual({ airport: "NAP", arrive_date: "2027-06-10", arrive_from: "12:00", arrive_to: "17:00", depart_date: "2027-06-17" });
    // Saving again replaces it; an empty airport clears it.
    expect(await as(t, ann).mutation(api.flights.setTarget, { tripId, airport: "FCO" })).toBe("ok");
    expect((await flights(t, ben, tripId)).target).toMatchObject({ airport: "FCO", arrive_date: null });
    expect(await as(t, ann).mutation(api.flights.setTarget, { tripId, airport: "" })).toBe("ok");
    expect((await flights(t, ben, tripId)).target).toBeNull();
  });

  test("each person adds their own flight, one per direction, and it remembers their airport", async () => {
    const { t, ann, ben, dee, tripId } = await setUp();
    expect(await as(t, dee).mutation(api.flights.saveFlight, { tripId, ...arrive })).toBe("not_found");
    expect(await as(t, ben).mutation(api.flights.saveFlight, { tripId, ...arrive, to: "JFK" })).toBe("invalid_airport");
    expect(await as(t, ben).mutation(api.flights.saveFlight, { tripId, ...arrive, date: null })).toBe("invalid_dates");
    expect(await as(t, ben).mutation(api.flights.saveFlight, { tripId, ...arrive, time: "9am" })).toBe("invalid_time");
    expect(await as(t, ben).mutation(api.flights.saveFlight, { tripId, ...arrive, flightNo: "the red one" })).toBe("invalid_flight_no");
    expect(await as(t, ben).mutation(api.flights.saveFlight, { tripId, ...arrive })).toBe("ok");
    expect(await as(t, ben).mutation(api.flights.saveFlight, { tripId, ...arrive, time: "16:40" })).toBe("ok");
    expect(await as(t, ben).mutation(api.flights.saveFlight, { tripId, direction: "depart", own: false, from: "NAP", to: "JFK", date: "2027-06-17" })).toBe("ok");

    const seen = await flights(t, ann, tripId);
    expect(seen.rows).toHaveLength(2);
    expect(seen.rows.find((r: { direction: string }) => r.direction === "arrive")).toEqual({
      user_id: ben, direction: "arrive", own: false, from: "JFK", to: "NAP", date: "2027-06-10", time: "16:40", flight_no: "DL 190", note: null,
    });
    expect((await as(t, ben).query(api.plan.board, { tripId }))!.viewer.home_airport).toBe("JFK");
    expect(await flights(t, dee, tripId)).toBeUndefined();

    expect(await as(t, ben).mutation(api.flights.removeFlight, { tripId, direction: "depart" })).toBe("ok");
    expect((await flights(t, ann, tripId)).rows).toHaveLength(1);
  });

  test("nobody has to fly: going another way keeps no flight details", async () => {
    const { t, ann, tripId } = await setUp();
    expect(await as(t, ann).mutation(api.flights.saveFlight, { tripId, ...arrive, own: true, note: "Driving down from Rome" })).toBe("ok");
    expect((await flights(t, ann, tripId)).rows).toEqual([
      { user_id: ann, direction: "arrive", own: true, from: null, to: null, date: null, time: null, flight_no: null, note: "Driving down from Rome" },
    ]);
  });

  test("flights go with the trip, with the account, and off the board when someone leaves", async () => {
    const { t, ann, ben, tripId } = await setUp();
    await as(t, ann).mutation(api.flights.setTarget, { tripId, airport: "NAP" });
    await as(t, ann).mutation(api.flights.saveFlight, { tripId, ...arrive });
    await as(t, ben).mutation(api.flights.saveFlight, { tripId, ...arrive });
    await as(t, ben).mutation(api.trips.leave, { tripId });
    expect((await flights(t, ann, tripId)).rows.map((r: { user_id: string }) => r.user_id)).toEqual([ann]);
    await as(t, ann).mutation(api.trips.remove, { tripId });
    const left = await t.run(async (ctx) => [await ctx.db.query("flights").collect(), await ctx.db.query("flightTargets").collect()]);
    expect(left).toEqual([[], []]);
  });
});
