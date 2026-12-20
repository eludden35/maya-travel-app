import { describe, expect, test } from "vitest";

import { api } from "./_generated/api";
import { as, newMember, newTest, newUser, type Test } from "./test.setup";

async function tripWithMembers(t: Test) {
  const olivia = await newMember(t, "olivia");
  const mia = await newMember(t, "mia");
  const stranger = await newMember(t, "stranger");
  const created = await as(t, olivia).mutation(api.trips.create, {
    name: "  Lisbon  ",
    currency: "EUR",
    description: "Pastéis",
    startDate: "2027-05-01",
    endDate: "2027-05-07",
  });
  expect(created.status).toBe("ok");
  const tripId = created.tripId!;
  await t.run(async (ctx) => {
    await ctx.db.insert("tripMembers", {
      tripId: tripId as never,
      userId: mia,
      role: "member",
      joinedAt: Date.now() + 1,
    });
  });
  return { olivia, mia, stranger, tripId };
}

describe("creating a trip", () => {
  test("a signed-out caller and a user without a profile can't", async () => {
    const t = newTest();
    expect((await t.mutation(api.trips.create, { name: "x", currency: "USD" })).status).toBe(
      "unauthorized",
    );
    const noProfile = await newUser(t, "new@example.com");
    expect(
      (await as(t, noProfile).mutation(api.trips.create, { name: "x", currency: "USD" })).status,
    ).toBe("unauthorized");
  });

  test("an onboarded user creates a private trip and becomes its organizer", async () => {
    const t = newTest();
    const { olivia, tripId } = await tripWithMembers(t);
    const trip = await as(t, olivia).query(api.trips.get, { tripId });
    expect(trip).toMatchObject({
      name: "Lisbon",
      visibility: "private",
      currency: "EUR",
      start_date: "2027-05-01",
      end_date: "2027-05-07",
      organizer_id: olivia,
    });
    const members = await as(t, olivia).query(api.trips.members, { tripId });
    expect(members.map((m) => [m.handle, m.role])).toEqual([
      ["olivia", "organizer"],
      ["mia", "member"],
    ]);
  });

  test.each([
    [{ name: "   " }, "invalid_name"],
    [{ name: "x".repeat(121) }, "invalid_name"],
    [{ name: "two\nlines" }, "invalid_name"],
    [{ name: "ok", description: "d".repeat(2001) }, "invalid_description"],
    [{ name: "ok", startDate: "2027-05-07", endDate: "2027-05-01" }, "invalid_dates"],
    [{ name: "ok", startDate: "3000-01-01" }, "invalid_dates"],
    [{ name: "ok", startDate: "2027-02-30" }, "invalid_dates"],
  ])("refuses %j with %s and charges nothing", async (details, status) => {
    const t = newTest();
    const olivia = await newMember(t, "olivia");
    const result = await as(t, olivia).mutation(api.trips.create, { currency: "USD", ...details });
    expect(result.status).toBe(status);
    const counters = await t.run((ctx) => ctx.db.query("rateLimitCounters").collect());
    expect(counters).toEqual([]);
  });

  test("an unsupported currency is refused", async () => {
    const t = newTest();
    const olivia = await newMember(t, "olivia");
    expect(
      (await as(t, olivia).mutation(api.trips.create, { name: "ok", currency: "JPY" })).status,
    ).toBe("invalid_currency");
  });

  test("trip_create allows 10 an hour", async () => {
    const t = newTest();
    const olivia = await newMember(t, "olivia");
    for (let i = 0; i < 10; i++) {
      expect(
        (await as(t, olivia).mutation(api.trips.create, { name: `T${i}`, currency: "USD" })).status,
      ).toBe("ok");
    }
    expect(
      (await as(t, olivia).mutation(api.trips.create, { name: "T11", currency: "USD" })).status,
    ).toBe("rate_limited");
  });
});

describe("who can see and change a trip", () => {
  test("a private trip is invisible to strangers and signed-out visitors", async () => {
    const t = newTest();
    const { stranger, tripId } = await tripWithMembers(t);
    expect(await as(t, stranger).query(api.trips.get, { tripId })).toBeNull();
    expect(await t.query(api.trips.get, { tripId })).toBeNull();
    expect(await as(t, stranger).query(api.trips.members, { tripId })).toEqual([]);
  });

  test("an unlisted trip opens by id, but its members stay members-only", async () => {
    const t = newTest();
    const { stranger, tripId } = await tripWithMembers(t);
    await t.run(async (ctx) => ctx.db.patch(tripId as never, { visibility: "unlisted" }));
    expect(await t.query(api.trips.get, { tripId })).not.toBeNull();
    expect(await as(t, stranger).query(api.trips.members, { tripId })).toEqual([]);
  });

  test("a malformed id is simply not found", async () => {
    const t = newTest();
    const olivia = await newMember(t, "olivia");
    expect(await as(t, olivia).query(api.trips.get, { tripId: "not-an-id" })).toBeNull();
    expect(await as(t, olivia).mutation(api.trips.leave, { tripId: "nope" })).toBe("not_found");
  });

  test("strangers get not_found, members get forbidden, the organizer may", async () => {
    const t = newTest();
    const { olivia, mia, stranger, tripId } = await tripWithMembers(t);
    const edit = { tripId, name: "Porto" };
    expect(await as(t, stranger).mutation(api.trips.update, edit)).toBe("not_found");
    expect(await as(t, stranger).mutation(api.trips.remove, { tripId })).toBe("not_found");
    expect(
      await as(t, stranger).mutation(api.trips.removeMember, { tripId, profileId: mia }),
    ).toBe("not_found");
    expect(await as(t, mia).mutation(api.trips.update, edit)).toBe("forbidden");
    expect(await as(t, mia).mutation(api.trips.remove, { tripId })).toBe("forbidden");
    expect(await as(t, olivia).mutation(api.trips.update, edit)).toBe("ok");
    const trip = await as(t, olivia).query(api.trips.get, { tripId });
    expect(trip).toMatchObject({ name: "Porto", description: null, start_date: null, currency: "EUR" });
  });

  test("members leave; the organizer can't; leaving twice finds nothing", async () => {
    const t = newTest();
    const { olivia, mia, tripId } = await tripWithMembers(t);
    expect(await as(t, olivia).mutation(api.trips.leave, { tripId })).toBe("organizer_cannot_leave");
    expect(await as(t, mia).mutation(api.trips.leave, { tripId })).toBe("ok");
    expect(await as(t, mia).query(api.trips.get, { tripId })).toBeNull();
    expect(await as(t, mia).mutation(api.trips.leave, { tripId })).toBe("not_found");
  });

  test("the organizer removes members, never themselves", async () => {
    const t = newTest();
    const { olivia, mia, stranger, tripId } = await tripWithMembers(t);
    expect(
      await as(t, olivia).mutation(api.trips.removeMember, { tripId, profileId: olivia }),
    ).toBe("cannot_remove_organizer");
    expect(
      await as(t, olivia).mutation(api.trips.removeMember, { tripId, profileId: stranger }),
    ).toBe("not_a_member");
    expect(await as(t, olivia).mutation(api.trips.removeMember, { tripId, profileId: mia })).toBe(
      "ok",
    );
    expect(await as(t, mia).query(api.trips.get, { tripId })).toBeNull();
  });

  test("an unsettled balance blocks leaving, removal and deletion", async () => {
    const t = newTest();
    const { olivia, mia, tripId } = await tripWithMembers(t);
    await as(t, olivia).mutation(api.money.createExpense, {
      tripId,
      payerId: olivia,
      description: "Dinner",
      amount: 6000,
      split: "equal",
      memberIds: [olivia, mia],
    });
    expect(await as(t, mia).mutation(api.trips.leave, { tripId })).toBe("unsettled_balance");
    expect(await as(t, olivia).mutation(api.trips.removeMember, { tripId, profileId: mia })).toBe(
      "unsettled_balance",
    );
    expect(await as(t, olivia).mutation(api.trips.remove, { tripId })).toBe("unsettled_balance");

    await as(t, mia).mutation(api.money.recordSettlement, {
      tripId,
      fromId: mia,
      toId: olivia,
      amount: 3000,
    });
    expect(await as(t, olivia).mutation(api.trips.remove, { tripId })).toBe("ok");
    expect(await as(t, olivia).query(api.trips.get, { tripId })).toBeNull();
    const left = await t.run(async (ctx) => ({
      members: await ctx.db.query("tripMembers").collect(),
      expenses: await ctx.db.query("expenses").collect(),
      shares: await ctx.db.query("expenseShares").collect(),
      settlements: await ctx.db.query("settlements").collect(),
    }));
    expect(left).toEqual({ members: [], expenses: [], shares: [], settlements: [] });
  });

  test("listMine shows the caller's trips with member counts", async () => {
    const t = newTest();
    const { olivia, stranger } = await tripWithMembers(t);
    const mine = await as(t, olivia).query(api.trips.listMine, {});
    expect(mine.map((trip) => [trip.name, trip.memberCount])).toEqual([["Lisbon", 2]]);
    expect(await as(t, stranger).query(api.trips.listMine, {})).toEqual([]);
  });
});
