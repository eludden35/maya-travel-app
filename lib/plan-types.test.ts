import { describe, expect, it } from "vitest";

import { dayRange, planCopy, shortDay } from "./plan-types";

describe("plan dates", () => {
  it("prints days the same on the server and in the browser", () => {
    expect(shortDay("2027-06-09")).toBe("Jun 9");
    expect(dayRange("2027-06-10", "2027-06-17")).toBe("Jun 10 – 17");
    expect(dayRange("2027-06-28", "2027-07-02")).toBe("Jun 28 – Jul 2");
    expect(dayRange("2027-06-10", "2027-06-10")).toBe("Jun 10");
    expect(dayRange("2027-06-10", null)).toBe("From Jun 10");
    expect(dayRange(null, "2027-06-10")).toBe("Until Jun 10");
    expect(dayRange(null, null)).toBeNull();
  });

  it("always has something to say about a refusal", () => {
    expect(planCopy("forbidden")).toMatch(/organizer and planners/);
    expect(planCopy("a status from the future")).toMatch(/went wrong/);
  });
});
