import { describe, expect, it } from "vitest";

import { exploreDates, exploreHref, readExploreFilters } from "@/lib/explore-filters";

describe("explore filters", () => {
  it("reads known values and ignores the rest", () => {
    expect(readExploreFilters({ vibe: "Coast", when: "90", size: "small" })).toEqual({
      vibe: "Coast",
      when: "90",
      size: "small",
    });
    expect(readExploreFilters({ vibe: "Crime", when: "7", size: ["small"] })).toEqual({
      vibe: null,
      when: null,
      size: null,
    });
  });

  it("turns a range into days", () => {
    expect(exploreDates("30", "2026-12-29")).toEqual({ from: "2026-12-29", to: "2027-01-28" });
    expect(exploreDates(null, "2026-12-29")).toEqual({});
  });

  it("round-trips through the address", () => {
    const filters = { vibe: "Coast", when: "30", size: null } as const;
    expect(exploreHref(filters, "map")).toBe("/explore?vibe=Coast&when=30&view=map");
    expect(exploreHref({ vibe: null, when: null, size: null }, "list")).toBe("/explore");
  });
});
