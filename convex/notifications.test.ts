import { describe, expect, test, vi } from "vitest";

import { api, internal } from "./_generated/api";
import type { Id } from "./_generated/dataModel";
import { addMembers, as, newMember, newTest, type Test } from "./test.setup";

async function setup(t: Test) {
  const ann = await newMember(t, "ann");
  const ben = await newMember(t, "ben");
  const cat = await newMember(t, "cat");
  const { tripId } = await as(t, ann).mutation(api.trips.create, { name: "Kyoto", currency: "USD" });
  await addMembers(t, tripId!, ben, cat);
  const { postId } = await as(t, ann).mutation(api.posts.create, { tripId: tripId!, body: "Dawn" });
  return { ann, ben, cat, tripId: tripId!, postId: postId! };
}

const alerts = (t: Test, who: Id<"users">, category?: "social" | "trips" | "money") =>
  as(t, who).query(api.notifications.list, { category });
const unread = async (t: Test, who: Id<"users">) =>
  (await as(t, who).query(api.notifications.unread, {})).notifications;

describe("alerts", () => {
  test("many people on one post fold into one; saves stay private; nothing about yourself", async () => {
    const t = newTest();
    const { ann, ben, cat, postId } = await setup(t);
    const react = (who: Id<"users">, kind: string) =>
      as(t, who).mutation(api.comments.react, { postId, kind, on: true });
    await react(ann, "wow");
    await react(ben, "save");
    expect(await alerts(t, ann)).toEqual([]);
    await react(ben, "wow");
    await react(ben, "join");
    await react(cat, "wow");
    expect(await alerts(t, ann)).toMatchObject([
      { kind: "reaction", actor: { handle: "cat" }, others: 1, count: 3, post: { id: postId }, read: false },
    ]);
    expect(await unread(t, ann)).toBe(1);
    // Once read, more of the same is news again.
    await as(t, ann).mutation(api.notifications.markRead, { before: Date.now() });
    expect(await unread(t, ann)).toBe(0);
    await as(t, ben).mutation(api.comments.add, { postId, body: "Nice" });
    expect((await alerts(t, ann)).map((n) => [n.kind, n.read])).toEqual([
      ["comment", false],
      ["reaction", true],
    ]);
    expect(await t.query(api.notifications.list, {})).toEqual([]);
  });

  test("mutes and blocks silence social news, even news that already arrived", async () => {
    const t = newTest();
    const { ann, ben, cat } = await setup(t);
    await as(t, ann).mutation(api.social.mute, { profileId: ben });
    await as(t, ben).mutation(api.social.follow, { profileId: ann });
    await as(t, cat).mutation(api.social.follow, { profileId: ann });
    expect((await alerts(t, ann)).map((n) => n.actor!.handle)).toEqual(["cat"]);
    await as(t, ann).mutation(api.social.block, { profileId: cat });
    expect(await alerts(t, ann)).toEqual([]);
    expect(await unread(t, ann)).toBe(0);
  });

  test("money news reaches the people on the bill, without amounts, and stops when they leave", async () => {
    const t = newTest();
    const { ann, ben, cat, tripId } = await setup(t);
    const split = {
      tripId,
      payerId: ann,
      description: "Ramen",
      amount: 98765,
      split: "exact" as const,
      memberIds: [ben],
      amounts: [98765],
    };
    expect((await as(t, ann).mutation(api.money.createExpense, split)).status).toBe("ok");
    expect((await as(t, ann).mutation(api.money.createExpense, split)).status).toBe("ok");
    const money = await alerts(t, ben, "money");
    expect(money).toMatchObject([
      { kind: "expense_added", count: 2, others: 0, actor: { handle: "ann" }, trip: { name: "Kyoto" } },
    ]);
    expect(JSON.stringify(money)).not.toMatch(/98765|987\.65|Ramen/);
    expect(await alerts(t, cat, "money")).toEqual([]);
    expect(await alerts(t, ann, "money")).toEqual([]);
    expect(await alerts(t, ben, "trips")).toEqual([]);

    const remind = (who: Id<"users">, profileId: Id<"users">) =>
      as(t, who).mutation(api.money.remind, { tripId, profileId });
    expect(await remind(ben, ann)).toBe("nothing_owed");
    expect(await remind(ann, cat)).toBe("nothing_owed");
    expect(await remind(ann, ben)).toBe("ok");
    expect(await remind(ann, ben)).toBe("already_reminded");

    await as(t, ben).mutation(api.money.recordSettlement, { tripId, fromId: ben, toId: ann, amount: 98765 * 2 });
    expect(await alerts(t, ann, "money")).toMatchObject([{ kind: "payment_recorded", actor: { handle: "ben" } }]);
    expect(await as(t, ben).mutation(api.trips.leave, { tripId })).toBe("ok");
    expect(await alerts(t, ben, "money")).toEqual([]);
  });

  test("a takedown tells the author, without naming a moderator", async () => {
    const t = newTest();
    const { ann, ben, postId } = await setup(t);
    const mod = await newMember(t, "mod", { moderator: true });
    await as(t, ben).mutation(api.posts.report, { postId, reason: "spam" });
    const [report] = await as(t, mod).query(api.reports.list, { open: true });
    await as(t, mod).mutation(api.reports.decide, { reportId: report!.id, decision: "resolve" });
    expect(await alerts(t, ann)).toMatchObject([{ kind: "taken_down", actor: null, post: { id: postId } }]);
  });

  test("old alerts are swept", async () => {
    vi.useFakeTimers();
    try {
      const t = newTest();
      const { ann, ben } = await setup(t);
      await as(t, ben).mutation(api.social.follow, { profileId: ann });
      vi.advanceTimersByTime(91 * 86_400_000);
      expect(await t.mutation(internal.users.sweepAlerts, {})).toBe(1);
    } finally {
      vi.useRealTimers();
    }
  });
});
