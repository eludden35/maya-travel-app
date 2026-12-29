import { describe, expect, test } from "vitest";

import { api } from "./_generated/api";
import type { Id } from "./_generated/dataModel";
import { as, newMember, newTest, type Test } from "./test.setup";

async function tripWith(
  t: Test,
  organizer: Id<"users">,
  members: Id<"users">[],
  visibility: "private" | "unlisted" | "public" = "private",
): Promise<Id<"trips">> {
  return await t.run(async (ctx) => {
    const now = Date.now();
    const tripId = await ctx.db.insert("trips", {
      organizerId: organizer,
      name: `${visibility} trip`,
      visibility,
      currency: "USD",
      updatedAt: now,
    });
    await ctx.db.insert("tripMembers", { tripId, userId: organizer, role: "organizer", joinedAt: now });
    for (const userId of members) {
      await ctx.db.insert("tripMembers", { tripId, userId, role: "member", joinedAt: now + 1 });
    }
    return tripId;
  });
}

describe("profiles.byHandle", () => {
  test("shows the profile, counts and how the two are connected", async () => {
    const t = newTest();
    const olivia = await newMember(t, "olivia");
    const ben = await newMember(t, "ben");
    await as(t, olivia).mutation(api.social.follow, { profileId: ben });

    expect(await as(t, olivia).query(api.profiles.byHandle, { handle: "BEN" })).toMatchObject({
      id: ben,
      handle: "ben",
      followers: 1,
      following: 0,
      relation: { isSelf: false, isFollowing: true, followsYou: false, isBlocking: false },
    });
    expect(
      (await as(t, ben).query(api.profiles.byHandle, { handle: "olivia" }))?.relation,
    ).toMatchObject({ isFollowing: false, followsYou: true });
    expect(
      (await as(t, ben).query(api.profiles.byHandle, { handle: "ben" }))?.relation.isSelf,
    ).toBe(true);
  });

  test("signed out and unknown handles get nothing", async () => {
    const t = newTest();
    const olivia = await newMember(t, "olivia");
    expect(await t.query(api.profiles.byHandle, { handle: "olivia" })).toBeNull();
    expect(await as(t, olivia).query(api.profiles.byHandle, { handle: "nobody" })).toBeNull();
  });

  test("a block hides the blocker from the blocked, and shows the blocker their own block", async () => {
    const t = newTest();
    const olivia = await newMember(t, "olivia");
    const ben = await newMember(t, "ben");
    await as(t, olivia).mutation(api.social.block, { profileId: ben });
    expect(await as(t, ben).query(api.profiles.byHandle, { handle: "olivia" })).toBeNull();
    expect(
      (await as(t, olivia).query(api.profiles.byHandle, { handle: "ben" }))?.relation.isBlocking,
    ).toBe(true);
  });
});

describe("trips.forProfile", () => {
  test("shared trips and public trips they organize; never private or merely joined ones", async () => {
    const t = newTest();
    const [olivia, ben, cleo] = [
      await newMember(t, "olivia"),
      await newMember(t, "ben"),
      await newMember(t, "cleo"),
    ];
    const shared = await tripWith(t, olivia, [ben]);
    const hosted = await tripWith(t, olivia, [], "public");
    await tripWith(t, olivia, [cleo]); // private, Ben isn't in it
    await tripWith(t, olivia, [], "unlisted"); // reachable by link only
    await tripWith(t, cleo, [olivia], "public"); // joined, not organized

    const seen = await as(t, ben).query(api.trips.forProfile, { profileId: olivia });
    expect(seen.map((trip) => trip.id).sort()).toEqual([shared, hosted].sort());
    expect(await as(t, olivia).query(api.trips.forProfile, { profileId: olivia })).toHaveLength(5);
    expect(await t.query(api.trips.forProfile, { profileId: olivia })).toEqual([]);
  });

  test("an outsider's card names nobody and counts no money (ADR 0002)", async () => {
    const t = newTest();
    const olivia = await newMember(t, "olivia");
    const ben = await newMember(t, "ben");
    const cleo = await newMember(t, "cleo");
    const tripId = await tripWith(t, olivia, [cleo], "public");
    await as(t, olivia).mutation(api.money.createExpense, {
      tripId,
      payerId: olivia,
      description: "Permit",
      amount: 7777,
      split: "equal",
      memberIds: [olivia, cleo],
    });

    const [card] = await as(t, ben).query(api.trips.forProfile, { profileId: olivia });
    expect(card).toMatchObject({ faces: [], noteCount: null, expenseCount: null });
    expect(JSON.stringify(card)).not.toContain("Cleo");
  });

  test("nothing across a block, either way", async () => {
    const t = newTest();
    const olivia = await newMember(t, "olivia");
    const ben = await newMember(t, "ben");
    await tripWith(t, olivia, [ben]);
    await as(t, ben).mutation(api.social.block, { profileId: olivia });
    expect(await as(t, ben).query(api.trips.forProfile, { profileId: olivia })).toEqual([]);
    expect(await as(t, olivia).query(api.trips.forProfile, { profileId: ben })).toEqual([]);
  });
});

describe("trips.cards", () => {
  test("faces organizer first; deleted expenses and removed notes aren't counted", async () => {
    const t = newTest();
    const olivia = await newMember(t, "olivia");
    const ben = await newMember(t, "ben");
    const tripId = await tripWith(t, olivia, [ben]);
    await t.run(async (ctx) => {
      const base = { tripId, payerId: olivia, amount: 100, split: "equal" as const, updatedAt: 1 };
      await ctx.db.insert("expenses", { ...base, description: "Taxi" });
      await ctx.db.insert("expenses", { ...base, description: "Gone", deletedAt: 2, deletedBy: olivia });
      await ctx.db.insert("tripPosts", { tripId, authorId: ben, body: "hi" });
      await ctx.db.insert("tripPosts", { tripId, authorId: ben, body: "no", takenDownAt: 3 });
    });
    const [card] = await as(t, ben).query(api.trips.cards, {});
    expect(card).toMatchObject({ memberCount: 2, noteCount: 1, expenseCount: 1 });
    expect(card?.faces.map((face) => face.display_name)).toEqual(["Olivia", "Ben"]);
    expect(await t.query(api.trips.cards, {})).toEqual([]);
  });
});

describe("destination, vibes and stamp", () => {
  test("saved, trimmed and cleared; bad values refused", async () => {
    const t = newTest();
    const olivia = await newMember(t, "olivia");
    const me = as(t, olivia);
    const made = await me.mutation(api.trips.create, {
      name: "Lisbon",
      currency: "USD",
      destination: "  Lisbon, Portugal ",
      vibes: ["City", "Food"],
      stamp: "lis 27",
    });
    expect(made.status).toBe("ok");
    const tripId = made.tripId!;
    expect(await me.query(api.trips.get, { tripId })).toMatchObject({
      destination: "Lisbon, Portugal",
      vibes: ["City", "Food"],
      stamp: "LIS 27",
    });
    expect(await me.mutation(api.trips.update, { tripId, name: "Lisbon" })).toBe("ok");
    expect(await me.query(api.trips.get, { tripId })).toMatchObject({
      destination: null,
      vibes: [],
      stamp: null,
    });
    const update = (extra: object) => me.mutation(api.trips.update, { tripId, name: "Lisbon", ...extra });
    expect(await update({ destination: "x".repeat(81) })).toBe("invalid_destination");
    expect(await update({ vibes: ["Nope"] })).toBe("invalid_vibes");
    expect(await update({ vibes: ["City", "City"] })).toBe("invalid_vibes");
    expect(await update({ vibes: ["City", "Food", "Slow", "Pool"] })).toBe("invalid_vibes");
    expect(await update({ stamp: "x".repeat(21) })).toBe("invalid_stamp");
  });
});
