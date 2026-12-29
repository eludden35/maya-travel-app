import { describe, expect, it } from "vitest";

import { isIsoDate, readTripCurrency, readTripDetails } from "@/lib/trip-fields";

function form(fields: Record<string, string>): FormData {
  const data = new FormData();
  for (const [key, value] of Object.entries(fields)) data.set(key, value);
  return data;
}

const NO_LOOK = { placeId: null, vibes: [], stamp: null, visibility: "private" };

describe("readTripDetails", () => {
  it("trims every field", () => {
    expect(
      readTripDetails(
        form({
          name: "  Porto weekend ",
          description: "\n Port wine and tiles. \n",
          start_date: " 2026-12-04",
          end_date: "2026-12-07 ",
        }),
      ),
    ).toEqual({
      name: "Porto weekend",
      description: "Port wine and tiles.",
      startDate: "2026-12-04",
      endDate: "2026-12-07",
      ...NO_LOOK,
    });
  });

  it("reads the place, vibes and stamp", () => {
    const data = form({ name: "Porto", place: " abc123 ", stamp: " OPO " });
    data.append("vibe", "City");
    data.append("vibe", "Food");
    expect(readTripDetails(data)).toMatchObject({
      placeId: "abc123",
      vibes: ["City", "Food"],
      stamp: "OPO",
    });
  });

  it("leaves an untouched place alone, and passes unmatched words on to be refused", () => {
    expect(readTripDetails(form({ name: "Porto", place: "keep" })).placeId).toBeUndefined();
    expect(readTripDetails(form({ name: "Porto", place: "" })).placeId).toBeNull();
    expect(readTripDetails(form({ name: "Porto", place: "unmatched" })).placeId).toBe("unmatched");
  });

  it("turns blank optional fields into null", () => {
    expect(
      readTripDetails(form({ name: "Porto", description: "   ", start_date: "", end_date: "" })),
    ).toEqual({
      name: "Porto",
      description: null,
      startDate: null,
      endDate: null,
      ...NO_LOOK,
    });
  });

  it("reads missing fields as empty", () => {
    expect(readTripDetails(new FormData())).toEqual({
      name: "",
      description: null,
      startDate: null,
      endDate: null,
      ...NO_LOOK,
    });
    expect(readTripCurrency(new FormData())).toBe("");
  });
});

describe("isIsoDate", () => {
  it.each(["2026-12-04", "2028-02-29", "1900-01-01", "2999-12-31"])("accepts %s", (value) => {
    expect(isIsoDate(value)).toBe(true);
  });

  it.each(["2026-02-29", "2026-13-01", "2026-12-32", "12/04/2026", "2026-1-4", "", "0050-01-01"])(
    "rejects %j",
    (value) => {
      expect(isIsoDate(value)).toBe(false);
    },
  );
});
