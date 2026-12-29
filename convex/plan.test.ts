import { afterEach, describe, expect, test, vi } from "vitest";

import { api, internal } from "./_generated/api";
import type { Id } from "./_generated/dataModel";
import { suggestedPick } from "./lib/plan";
import { publicUrl, readPreview } from "./plan";
import { addMembers, as, newMember, newPlace, newTest, type Test } from "./test.setup";

afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

/** Ann organizes; Ben and Cat are members; Dee isn't on the trip. */
async function setUp() {
  const t = newTest();
  const [ann, ben, cat, dee] = await Promise.all(["ann", "ben", "cat", "dee"].map((h) => newMember(t, h)));
  const tripId = (await as(t, ann!).mutation(api.trips.create, { name: "Kyoto", currency: "USD", visibility: "public", placeId: await newPlace(t) })).tripId!;
  await addMembers(t, tripId, ben!, cat!);
  return { t, ann: ann!, ben: ben!, cat: cat!, dee: dee!, tripId };
}

const stay = async (t: Test, who: Id<"users">, tripId: string, more: object = {}) =>
  await as(t, who).mutation(api.plan.createDecision, { tripId, kind: "stay", title: "Where we stay", ...more });
const option = async (t: Test, who: Id<"users">, decisionId: string, title: string, more: object = {}) =>
  (await as(t, who).mutation(api.plan.addOption, { decisionId, title, ...more })).id!;
// eslint-disable-next-line @typescript-eslint/no-explicit-any -- tests reach into the board freely
const board = async (t: Test, who: Id<"users">, tripId: string): Promise<any> =>
  await as(t, who).query(api.plan.board, { tripId });

describe("the suggested pick", () => {
  const tally = (id: string, love: number, fine: number, no: number, price: number | null = null) => ({ id, love, fine, no, price });
  test("most support, then fewest objections, then cheapest, then first", () => {
    expect(suggestedPick([])).toBeNull();
    expect(suggestedPick([tally("a", 0, 0, 0)])).toBeNull();
    expect(suggestedPick([tally("a", 1, 0, 0), tally("b", 2, 0, 0)])).toBe("b");
    // Same support; b has an objection.
    expect(suggestedPick([tally("a", 0, 2, 0), tally("b", 2, 0, 1)])).toBe("a");
    expect(suggestedPick([tally("a", 1, 0, 0, 900), tally("b", 1, 0, 0, 500)])).toBe("b");
    expect(suggestedPick([tally("a", 1, 0, 0), tally("b", 1, 0, 0)])).toBe("a");
  });
  test("never something people mostly said no to", () => {
    expect(suggestedPick([tally("a", 1, 0, 1), tally("b", 0, 0, 2)])).toBeNull();
  });
});

describe("planning together", () => {
  test("members see the plan; nobody else does, even on a public trip", async () => {
    const { t, ann, ben, dee, tripId } = await setUp();
    const { id } = await stay(t, ann, tripId);
    await option(t, ben, id!, "Machiya house", { price: 90000 });
    expect((await board(t, ben, tripId)).decisions).toHaveLength(1);
    expect(await board(t, dee, tripId)).toBeNull();
    expect(await t.query(api.plan.board, { tripId })).toBeNull();
    expect((await as(t, dee).mutation(api.plan.addOption, { decisionId: id!, title: "Sneaky" })).status).toBe("not_found");
    expect(await as(t, dee).mutation(api.plan.answer, { optionId: id!, level: "love" })).toBe("not_found");
  });

  test("only the organizer and planners open and lock decisions; the organizer names planners", async () => {
    const { t, ann, ben, cat, tripId } = await setUp();
    expect((await stay(t, ben, tripId)).status).toBe("forbidden");
    expect(await as(t, ben).mutation(api.plan.setPlanner, { tripId, userId: ben, on: true })).toBe("forbidden");
    expect(await as(t, ann).mutation(api.plan.setPlanner, { tripId, userId: ann, on: true })).toBe("not_a_member");
    expect(await as(t, ann).mutation(api.plan.setPlanner, { tripId, userId: ben, on: true })).toBe("ok");
    const { id } = await stay(t, ben, tripId);
    const house = await option(t, cat, id!, "Machiya house");
    expect(await as(t, cat).mutation(api.plan.lock, { decisionId: id!, optionId: house })).toBe("forbidden");
    expect(await as(t, ben).mutation(api.plan.lock, { decisionId: id!, optionId: house })).toBe("ok");
    expect(await as(t, cat).mutation(api.plan.reopen, { decisionId: id! })).toBe("forbidden");
    expect((await board(t, cat, tripId)).viewer).toMatchObject({ can_lock: false, is_organizer: false });
    expect((await board(t, ben, tripId)).viewer.can_lock).toBe(true);
    // Everyone else hears about it, once per kind.
    expect((await as(t, cat).query(api.notifications.list, {})).map((n) => n.kind).sort()).toEqual(["plan_locked", "plan_opened"]);
  });

  test("answers add up to a suggested pick, and can be changed or taken back", async () => {
    const { t, ann, ben, cat, tripId } = await setUp();
    const { id } = await stay(t, ann, tripId);
    const house = await option(t, ann, id!, "Machiya house", { price: 90000 });
    const hotel = await option(t, ben, id!, "Station hotel", { price: 60000 });
    const say = (who: Id<"users">, optionId: string, level: "love" | "fine" | "no" | null) =>
      as(t, who).mutation(api.plan.answer, { optionId, level });
    expect((await board(t, ann, tripId)).decisions[0].suggested_option_id).toBeNull();
    await say(ann, house, "love");
    await say(ben, house, "fine");
    await say(cat, hotel, "love");
    await say(cat, house, "no");
    let decision = (await board(t, ann, tripId)).decisions[0];
    // House: 2 + 1 - 2 = 1; hotel: 2.
    expect(decision.suggested_option_id).toBe(hotel);
    expect(decision.options[0].answers).toEqual({ love: [ann], fine: [ben], no: [cat] });
    await say(cat, house, "love");
    await say(cat, hotel, null);
    decision = (await board(t, ann, tripId)).decisions[0];
    expect(decision.suggested_option_id).toBe(house);
    expect(decision.options[1].answers.love).toEqual([]);
  });

  test("locking puts it on the itinerary; reopening takes that back", async () => {
    const { t, ann, tripId } = await setUp();
    const { id } = await stay(t, ann, tripId, { startDate: "2027-06-10", endDate: "2027-06-13" });
    const house = await option(t, ann, id!, "Machiya house");
    const hotel = await option(t, ann, id!, "Station hotel");
    await as(t, ann).mutation(api.plan.lock, { decisionId: id!, optionId: house });
    const moments = () => as(t, ann).query(api.moments.list, { tripId });
    expect(await moments()).toMatchObject([{ title: "Stay: Machiya house", date: "2027-06-10" }]);
    expect((await board(t, ann, tripId)).decisions[0]).toMatchObject({ status: "decided", chosen_option_id: house });
    expect(await as(t, ann).mutation(api.plan.removeOption, { optionId: house })).toBe("locked_in");
    // Changing the pick swaps the itinerary item instead of adding one.
    await as(t, ann).mutation(api.plan.lock, { decisionId: id!, optionId: hotel });
    expect(await moments()).toMatchObject([{ title: "Stay: Station hotel" }]);
    await as(t, ann).mutation(api.plan.reopen, { decisionId: id! });
    expect(await moments()).toEqual([]);
    expect((await board(t, ann, tripId)).decisions[0]).toMatchObject({ status: "open", chosen_option_id: null });
  });

  test("anyone can step out, and the cost is split only among those going", async () => {
    const { t, ann, ben, cat, tripId } = await setUp();
    const { id } = await stay(t, ann, tripId);
    const house = await option(t, ann, id!, "Machiya house", { price: 90001 });
    expect(await as(t, ben).mutation(api.plan.splitCost, { decisionId: id! })).toBe("not_decided");
    await as(t, ann).mutation(api.plan.lock, { decisionId: id!, optionId: house });
    expect(await as(t, cat).mutation(api.plan.setOut, { decisionId: id!, out: true, note: "Staying with family" })).toBe("ok");
    expect((await board(t, ann, tripId)).decisions[0].out).toEqual([{ user_id: cat, note: "Staying with family" }]);
    expect(await as(t, cat).mutation(api.plan.splitCost, { decisionId: id! })).toBe("not_going");
    expect(await as(t, ben).mutation(api.plan.splitCost, { decisionId: id! })).toBe("ok");
    expect(await as(t, ann).mutation(api.plan.splitCost, { decisionId: id! })).toBe("already_split");
    const nets = async () => {
      const balances = await as(t, ann).query(api.money.balances, { tripId });
      return [ben, ann, cat].map((who) => balances.find((b) => b.member_id === who)?.net);
    };
    // Ben paid 900.01 for two: he's owed Ann's half. Cat owes nothing.
    expect(await nets()).toEqual([45000, -45000, 0]);
    expect((await board(t, ann, tripId)).decisions[0].cost_split).toBe(true);
    // Reopening leaves the ledger alone.
    await as(t, ann).mutation(api.plan.reopen, { decisionId: id! });
    expect(await nets()).toEqual([45000, -45000, 0]);
    expect(await as(t, cat).mutation(api.plan.setOut, { decisionId: id!, out: false })).toBe("ok");
    expect((await board(t, ann, tripId)).decisions[0].out).toEqual([]);
  });

  test("bad input is refused", async () => {
    const { t, ann, tripId } = await setUp();
    expect((await stay(t, ann, tripId, { title: " " })).status).toBe("invalid_title");
    expect((await stay(t, ann, tripId, { startDate: "2027-06-10", endDate: "2027-06-01" })).status).toBe("invalid_dates");
    const { id } = await stay(t, ann, tripId);
    const add = async (more: object) => (await as(t, ann).mutation(api.plan.addOption, { decisionId: id!, title: "X", ...more })).status;
    expect(await add({ url: "javascript:alert(1)" })).toBe("invalid_url");
    expect(await add({ price: -5 })).toBe("invalid_price");
    expect(await add({ seats: 0 })).toBe("invalid_seats");
    expect(await add({ time: "09:00" })).toBe("invalid_time");
    expect(await add({ url: "https://example.com/a", price: 100, seats: 4, mode: "rental" })).toBe("ok");
  });

  test("deleting the trip or an account leaves nothing of the plan pointing at them", async () => {
    const { t, ann, ben, tripId } = await setUp();
    const { id } = await stay(t, ann, tripId);
    const house = await option(t, ben, id!, "Machiya house");
    await as(t, ben).mutation(api.plan.answer, { optionId: house, level: "love" });
    await as(t, ben).mutation(api.plan.setOut, { decisionId: id!, out: true });
    vi.useFakeTimers();
    expect(await as(t, ben).mutation(api.account.deleteMine, { confirm: "ben" })).toBe("ok");
    await t.finishAllScheduledFunctions(vi.runAllTimers);
    for (const table of ["planOptions", "planAnswers", "planOptOuts"] as const) {
      expect(JSON.stringify(await t.run((ctx) => ctx.db.query(table).collect())), table).not.toContain(ben);
    }
    expect((await board(t, ann, tripId)).decisions[0].options).toMatchObject([{ title: "Machiya house", added_by: null }]);
    expect(await as(t, ann).mutation(api.trips.remove, { tripId })).toBe("ok");
    for (const table of ["planDecisions", "planOptions", "planAnswers", "planOptOuts"] as const) {
      expect(await t.run((ctx) => ctx.db.query(table).collect()), table).toEqual([]);
    }
  });
});

describe("link previews", () => {
  test("only public https addresses are read", () => {
    for (const bad of [
      "http://example.com",
      "https://localhost/x",
      "https://127.0.0.1/",
      "https://10.0.0.8/",
      "https://[::1]/",
      "https://printer/",
      "https://nas.local/",
      "https://db.internal/",
      "https://user:pw@example.com/",
      "https://example.com:8443/",
      "ftp://example.com",
      "not a url",
    ]) {
      expect(publicUrl(bad), bad).toBeNull();
    }
    expect(publicUrl(" https://www.example.com/stay?id=1 ")?.href).toBe("https://www.example.com/stay?id=1");
  });

  test("reads the title and picture a page offers", () => {
    const page = new URL("https://stays.example.com/rooms/1");
    expect(
      readPreview(`<meta content="Loft &amp; garden" property="og:title"><meta property="og:image" content="/img/a.jpg">`, page),
    ).toEqual({ title: "Loft & garden", picture: new URL("https://stays.example.com/img/a.jpg") });
    expect(readPreview("<title> Plain  page </title>", page)).toEqual({ title: "Plain page", picture: null });
    // A picture on a private address is ignored.
    expect(readPreview(`<meta property="og:image" content="https://10.0.0.1/a.jpg">`, page).picture).toBeNull();
  });

  test("a preview fills an option's picture, for the person who looked it up only", async () => {
    const { t, ann, ben, tripId } = await setUp();
    const { id } = await stay(t, ann, tripId);
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: URL | string) =>
        String(url).endsWith(".jpg")
          ? new Response(new Uint8Array([1, 2, 3]), { headers: { "content-type": "image/jpeg" } })
          : new Response(`<meta property="og:title" content="Canal loft"><meta property="og:image" content="https://cdn.example.com/a.jpg">`, {
              headers: { "content-type": "text/html; charset=utf-8" },
            }),
      ),
    );
    expect((await t.action(api.plan.preview, { url: "https://example.com/1" })).status).toBe("unauthorized");
    expect((await as(t, ann).action(api.plan.preview, { url: "https://localhost/1" })).status).toBe("invalid_url");
    const found = await as(t, ann).action(api.plan.preview, { url: "https://example.com/1" });
    expect(found).toMatchObject({ status: "ok", title: "Canal loft" });
    expect(found.image_url).toBeTruthy();
    // Ben can't claim Ann's preview.
    const bens = await option(t, ben, id!, "Mine", { previewId: found.preview_id });
    const anns = await option(t, ann, id!, "Canal loft", { previewId: found.preview_id, url: "https://example.com/1" });
    const options = (await board(t, ann, tripId)).decisions[0].options;
    expect(options.find((o: { id: string }) => o.id === bens).image_url).toBeNull();
    expect(options.find((o: { id: string }) => o.id === anns).image_url).toBeTruthy();
    // Unused previews are swept after a day.
    await as(t, ann).action(api.plan.preview, { url: "https://example.com/2" });
    vi.useFakeTimers({ now: Date.now() + 25 * 3600 * 1000 });
    expect(await t.mutation(internal.plan.sweepPreviews, {})).toBe(1);
  });
});

describe("decide-by reminders", () => {
  const day = (ahead: number) => new Date(Date.now() + ahead * 86_400_000).toISOString().slice(0, 10);

  test("tell the people who haven't answered, once per date", async () => {
    const { t, ann, ben, cat, tripId } = await setUp();
    const due = (await stay(t, ann, tripId, { title: "Due soon", decideBy: day(1) })).id!;
    await stay(t, ann, tripId, { title: "No options yet", decideBy: day(1) });
    const later = (await stay(t, ann, tripId, { title: "Later", decideBy: day(30) })).id!;
    const villa = await option(t, ann, due, "Villa");
    await option(t, ann, later, "Hut");
    await as(t, ben).mutation(api.plan.answer, { optionId: villa, level: "love" });

    const nudges = async () =>
      (await t.run(async (ctx) => await ctx.db.query("notifications").collect())).filter((n) => n.kind === "plan_nudge");
    expect(await t.mutation(internal.plan.nudge, {})).toBe(1);
    expect((await nudges()).map((n) => n.userId)).toEqual([cat]);

    expect(await t.mutation(internal.plan.nudge, {})).toBe(0);
    // A new date earns a new reminder.
    expect(await as(t, ann).mutation(api.plan.updateDecision, { decisionId: due, title: "Due soon", decideBy: day(2) })).toBe("ok");
    await t.mutation(internal.plan.nudge, {});
    expect(await nudges()).toHaveLength(1); // still unread, so it folds into the same line
  });

  test("leave decided and undated decisions alone", async () => {
    const { t, ann, tripId } = await setUp();
    const undated = (await stay(t, ann, tripId)).id!;
    await option(t, ann, undated, "Villa");
    const decided = (await stay(t, ann, tripId, { title: "Done", decideBy: day(1) })).id!;
    const pick = await option(t, ann, decided, "Inn");
    await as(t, ann).mutation(api.plan.lock, { decisionId: decided, optionId: pick });
    expect(await t.mutation(internal.plan.nudge, {})).toBe(0);
  });
});

describe("things to do", () => {
  test("anyone has ideas; planners put them on the itinerary and take them off", async () => {
    const { t, ann, ben, tripId } = await setUp();
    const idea = (await as(t, ben).mutation(api.plan.addOption, { tripId, title: "Tea ceremony", place: "Gion" })).id!;
    await as(t, ben).mutation(api.plan.answer, { optionId: idea, level: "love" });
    const moments = async () => await t.run(async (ctx) => await ctx.db.query("tripMoments").collect());

    expect(await as(t, ben).mutation(api.plan.planIdea, { optionId: idea, date: "2027-04-02" })).toBe("forbidden");
    expect(await as(t, ann).mutation(api.plan.planIdea, { optionId: idea, date: "nope" })).toBe("invalid_dates");
    expect(await as(t, ann).mutation(api.plan.planIdea, { optionId: idea, date: "2027-04-02", time: "25:00" })).toBe("invalid_time");
    expect(await as(t, ann).mutation(api.plan.planIdea, { optionId: idea, date: "2027-04-02", time: "10:30" })).toBe("ok");
    expect(await moments()).toMatchObject([{ title: "Tea ceremony", date: "2027-04-02", time: "10:30", place: "Gion" }]);
    const ideas = (await board(t, ben, tripId)).decisions[0].options;
    expect(ideas[0]).toMatchObject({ on_itinerary: true, date: "2027-04-02" });

    // Planning it again moves it; it's never on twice.
    expect(await as(t, ann).mutation(api.plan.planIdea, { optionId: idea, date: "2027-04-03" })).toBe("ok");
    expect(await moments()).toMatchObject([{ date: "2027-04-03" }]);
    expect(await as(t, ben).mutation(api.plan.unplanIdea, { optionId: idea })).toBe("forbidden");
    expect(await as(t, ann).mutation(api.plan.unplanIdea, { optionId: idea })).toBe("ok");
    expect(await moments()).toEqual([]);
    expect((await board(t, ben, tripId)).decisions[0].options[0].answers.love).toEqual([ben]);

    // Removing an idea takes its itinerary item with it.
    await as(t, ann).mutation(api.plan.planIdea, { optionId: idea, date: "2027-04-03" });
    expect(await as(t, ben).mutation(api.plan.removeOption, { optionId: idea })).toBe("ok");
    expect(await moments()).toEqual([]);
  });

  test("a stay's options can't be planned like ideas", async () => {
    const { t, ann, tripId } = await setUp();
    const { id } = await stay(t, ann, tripId);
    const villa = await option(t, ann, id!, "Villa");
    expect(await as(t, ann).mutation(api.plan.planIdea, { optionId: villa, date: "2027-04-02" })).toBe("forbidden");
  });
});

describe("getting around", () => {
  test("a ride has a mode, seats and a driver; locking it puts the leg on the itinerary", async () => {
    const { t, ann, ben, dee, tripId } = await setUp();
    const leg = (await as(t, ann).mutation(api.plan.createDecision, { tripId, kind: "transport", title: "Airport to the house", startDate: "2027-04-01" })).id!;
    expect((await as(t, ben).mutation(api.plan.addOption, { decisionId: leg, title: "Van", mode: "rental", seats: 0 })).status).toBe("invalid_seats");
    expect((await as(t, ben).mutation(api.plan.addOption, { decisionId: leg, title: "Van", mode: "rental", driverId: dee })).status).toBe("not_a_member");
    const van = await option(t, ben, leg, "Rental van", { mode: "rental", seats: 2, driverId: ben, price: 30000 });
    await option(t, ann, leg, "Train and bus", { mode: "transit" });
    expect((await board(t, ann, tripId)).decisions[0].options[0]).toMatchObject({ mode: "rental", seats: 2, driver_id: ben });

    expect(await as(t, ann).mutation(api.plan.lock, { decisionId: leg, optionId: van })).toBe("ok");
    const moments = await t.run(async (ctx) => await ctx.db.query("tripMoments").collect());
    expect(moments).toMatchObject([{ title: "Airport to the house: Rental van", date: "2027-04-01" }]);
    // Nobody is forced into the van, and the cost follows who's riding.
    expect(await as(t, ben).mutation(api.plan.setOut, { decisionId: leg, out: true, note: "Taking the train" })).toBe("ok");
    expect(await as(t, ann).mutation(api.plan.splitCost, { decisionId: leg })).toBe("ok");
    const shares = await t.run(async (ctx) => await ctx.db.query("expenseShares").collect());
    expect(shares.map((s) => s.memberId).sort()).not.toContain(ben);
  });
});
