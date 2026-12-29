import { describe, expect, test } from "vitest";

import { isPastTrip, splitTrips, stampLines, todayIso } from "@/lib/trip-look";

const trip = (name: string, destination: string | null = null, stamp: string | null = null) => ({
  name,
  destination,
  stamp,
});

describe("stampLines", () => {
  test("the organizer's words win, then the destination, then the name", () => {
    expect(stampLines(trip("Beach", "Lisbon, Portugal", "LIS 27"))).toEqual(["LIS 27"]);
    expect(stampLines(trip("Beach", "Lisbon, Portugal"))).toEqual(["LISBON", "PORTUGAL"]);
    expect(stampLines(trip("Beach", "Paris, Texas, United States"))).toEqual(["PARIS", "TEXAS"]);
    expect(stampLines(trip("Joshua Tree climbing"))).toEqual(["JOSHUA TREE", "CLIMBING"]);
  });
  test("long words are clipped, and there is always something to print", () => {
    expect(stampLines(trip("x", "Llanfairpwllgwyngyll"))).toEqual(["LLANFAIRPWLL"]);
    expect(stampLines(trip(" "))).toEqual(["JTSN"]);
  });
});

describe("splitTrips", () => {
  const dated = (id: string, start_date: string | null, end_date: string | null) => ({
    id,
    start_date,
    end_date,
  });
  test("soonest first, undated last, past newest first", () => {
    const { upcoming, past } = splitTrips(
      [
        dated("undated", null, null),
        dated("later", "2027-06-10", "2027-06-17"),
        dated("old", "2025-01-01", "2025-01-02"),
        dated("now", "2026-12-28", "2026-12-29"),
        dated("recent", "2026-12-04", "2026-12-07"),
      ],
      "2026-12-29",
    );
    expect(upcoming.map((t) => t.id)).toEqual(["now", "later", "undated"]);
    expect(past.map((t) => t.id)).toEqual(["recent", "old"]);
  });
  test("a trip ending today isn't over", () => {
    expect(isPastTrip(dated("t", null, "2026-12-29"), "2026-12-29")).toBe(false);
    expect(isPastTrip(dated("t", "2026-12-28", null), "2026-12-29")).toBe(true);
  });
  test("a day ends only once it has ended everywhere", () => {
    expect(todayIso(new Date("2026-12-30T11:00:00Z"))).toBe("2026-12-29");
    expect(todayIso(new Date("2026-12-30T12:00:00Z"))).toBe("2026-12-30");
  });
});
