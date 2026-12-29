import { describe, expect, it } from "vitest";

import { MODES, modeLabel, seatNote, areaProgress, dayRange, daysUntil, dueCopy, myProgress, nextStep, planCopy, shortDay } from "./plan-types";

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

describe("the next step", () => {
  const TODAY = "2027-04-28";
  const members = [{ id: "me" }, { id: "bo" }];
  const opt = (id: string, love: string[] = []) => ({ id, title: id, price: null, answers: { love, fine: [], no: [] } });
  const decision = (over: object) => ({ id: "d1", kind: "stay", title: "Where we stay", status: "open", decide_by: null, suggested_option_id: null, chosen_option_id: null, options: [], out: [], ...over });
  // eslint-disable-next-line @typescript-eslint/no-explicit-any -- a board cut down to what the function reads
  const board = (decisions: object[], canLock = false, flights: object = { target: null, rows: [] }): any => ({
    viewer: { id: "me", can_lock: canLock, is_organizer: canLock },
    members,
    decisions,
    flights,
  });

  it("starts planners off and tells members there's nothing yet", () => {
    expect(nextStep(board([], true), TODAY).kind).toBe("start");
    expect(nextStep(board([]), TODAY).kind).toBe("idle");
  });

  it("asks for the first option, then for this person's answer", () => {
    expect(nextStep(board([decision({})]), TODAY).kind).toBe("add_option");
    const step = nextStep(board([decision({ options: [opt("villa")], decide_by: "2027-05-01" })]), TODAY);
    expect(step.kind).toBe("answer");
    expect(step.detail).toContain("Decide by May 1, in 3 days.");
    expect(step.decisionId).toBe("d1");
  });

  it("puts the soonest decide-by date first", () => {
    const step = nextStep(
      board([decision({ id: "late", options: [opt("a")], decide_by: "2027-06-01" }), decision({ id: "soon", options: [opt("b")], decide_by: "2027-05-01" })]),
      TODAY,
    );
    expect(step.decisionId).toBe("soon");
  });

  it("tells planners what's ready to lock, and everyone else to wait", () => {
    const all = decision({ options: [opt("villa", ["me", "bo"])], suggested_option_id: "villa" });
    expect(nextStep(board([all], true), TODAY).kind).toBe("lock");
    expect(nextStep(board([all]), TODAY).kind).toBe("wait");
    const some = decision({ options: [opt("villa", ["me"])], suggested_option_id: "villa" });
    expect(nextStep(board([some], true), TODAY).detail).toContain("Waiting on 1 person");
    // Past its date, a planner can lock without everyone.
    expect(nextStep(board([{ ...some, decide_by: "2027-04-28" }], true), TODAY).kind).toBe("lock");
  });

  it("asks for a flight once there's somewhere to aim for, and counts who has said", () => {
    const target = { airport: "NAP", arrive_date: "2027-06-10", arrive_from: null, arrive_to: null, depart_date: null };
    const waiting = board([], false, { target, rows: [{ user_id: "bo", direction: "arrive" }] });
    expect(nextStep(waiting, TODAY)).toMatchObject({ title: "Add your flight", decisionId: "flights" });
    expect(nextStep(waiting, TODAY).detail).toContain("Aim to land at NAP on Jun 10.");
    expect(areaProgress(waiting, "flights")).toEqual({ done: 1, total: 2 });
    const said = board([], false, { target, rows: [{ user_id: "me", direction: "arrive" }, { user_id: "me", direction: "depart" }] });
    expect(nextStep(said, TODAY).title).not.toBe("Add your flight");
    expect(areaProgress(board([]), "flights")).toEqual({ done: 0, total: 0 });
  });

  it("says when it's all decided, and counts progress", () => {
    const done = decision({ status: "decided", chosen_option_id: "villa", options: [opt("villa")] });
    expect(nextStep(board([done]), TODAY).kind).toBe("done");
    const b = board([done, decision({ id: "d2", options: [opt("x")] })]);
    expect(areaProgress(b, "stay")).toEqual({ done: 1, total: 2 });
    expect(myProgress(b)).toEqual({ done: 1, total: 2 });
    expect(dueCopy("2027-04-27", TODAY)).toBe("yesterday");
    expect(daysUntil("2027-05-08", TODAY)).toBe(10);
  });
});

describe("rides", () => {
  it("names each way of getting around", () => {
    expect(MODES.map((m) => m.id)).toEqual(["transit", "rental", "driver", "rideshare", "walk", "other"]);
    expect(modeLabel("driver")).toBe("Private driver");
    expect(modeLabel(null)).toBeNull();
  });

  it("says whether everyone fits, without refusing anyone", () => {
    expect(seatNote(null, 6)).toBeNull();
    expect(seatNote(7, 6)).toBe("7 seats, room for all 6");
    expect(seatNote(5, 7)).toBe("5 seats for 7 people: 2 will need another way");
    expect(seatNote(1, 2)).toBe("1 seat for 2 people: 1 will need another way");
  });
});
