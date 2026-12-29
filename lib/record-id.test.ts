import { describe, expect, it } from "vitest";

import { isRecordId } from "@/lib/record-id";

describe("isRecordId", () => {
  it("accepts a Convex id", () => {
    expect(isRecordId("jd7f4m2q8r9s0t1v2w3x4y5z6a7b8c9d")).toBe(true);
  });

  it.each([null, undefined, 42, "", "not-an-id", "11111111-1111-4111-8111-111111111111", "(id,eq.1)", "JD7F4M2Q8R9S0T1V2W3X4Y5Z6A7B8C9D"])(
    "rejects %s",
    (value) => {
      expect(isRecordId(value)).toBe(false);
    },
  );
});
