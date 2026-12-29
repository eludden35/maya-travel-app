import { describe, expect, test } from "vitest";

import { placeSearchNote } from "@/lib/place-types";

describe("placeSearchNote", () => {
  test("says nothing when there's a list to look at", () => {
    expect(placeSearchNote("ok", 3, "lis")).toBeNull();
    expect(placeSearchNote("invalid_query", 0, "l")).toBeNull();
  });
  test("tells a typo from an outage, and always offers a way on", () => {
    expect(placeSearchNote("ok", 0, "Lisbonnn")).toContain("No place matches “Lisbonnn”");
    for (const status of ["unavailable", "not_set_up", "unknown"]) {
      expect(placeSearchNote(status, 0, "lis")).toContain("leave this empty");
    }
    expect(placeSearchNote("rate_limited", 0, "lis")).toContain("try again");
  });
});
