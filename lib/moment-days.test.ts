import { describe, expect, it } from "vitest";

import { formatMomentDay, formatMomentTime, groupByDay } from "@/lib/moment-days";

describe("itinerary days", () => {
  it("groups moments in the order they come", () => {
    const days = groupByDay([{ date: "2027-06-10" }, { date: "2027-06-10" }, { date: null }]);
    expect(days.map(({ day, moments }) => [day, moments.length])).toEqual([["2027-06-10", 2], [null, 1]]);
  });

  it("reads as a day and a time", () => {
    expect(formatMomentDay("2027-06-10")).toBe("Thursday, June 10");
    expect(formatMomentDay(null)).toBe("Not scheduled");
    expect(["00:05", "09:10", "12:00", "21:30"].map(formatMomentTime)).toEqual([
      "12:05 AM",
      "9:10 AM",
      "12:00 PM",
      "9:30 PM",
    ]);
  });
});
