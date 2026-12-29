import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";

import { api, components } from "./_generated/api";
import type { Id, TableNames } from "./_generated/dataModel";
import schema from "./schema";
import { addMembers, as, newMember, newPlace, newTest, newUpload, type Test } from "./test.setup";

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

async function trip(t: Test, who: Id<"users">, name: string) {
  return (await as(t, who).mutation(api.trips.create, { name, currency: "USD", visibility: "public", placeId: await newPlace(t) })).tripId!;
}
const leave = (t: Test, who: Id<"users">, confirm: string) =>
  as(t, who).mutation(api.account.deleteMine, { confirm });

describe("deleting an account", () => {
  test("needs the right handle and every trip settled", async () => {
    const t = newTest();
    const ann = await newMember(t, "ann");
    const ben = await newMember(t, "ben");
    const tripId = await trip(t, ann, "Kyoto");
    await addMembers(t, tripId, ben);
    await as(t, ann).mutation(api.money.createExpense, {
      tripId,
      payerId: ann,
      description: "Ramen",
      amount: 1000,
      split: "equal",
      memberIds: [ann, ben],
    });
    expect(await t.mutation(api.account.deleteMine, { confirm: "ann" })).toBe("unauthorized");
    expect(await leave(t, ben, "ann")).toBe("wrong_handle");
    expect(await leave(t, ben, "ben")).toBe("unsettled_balance");
    expect(await as(t, ben).query(api.account.deletionPreview, {})).toMatchObject({
      unsettled: [{ name: "Kyoto" }],
      handed_over: [],
    });
    await as(t, ben).mutation(api.money.recordSettlement, { tripId, fromId: ben, toId: ann, amount: 500 });
    expect(await leave(t, ben, " @Ben ")).toBe("ok");
    // Ann's balance still adds up, and the ledger still has both lines.
    const balances = await as(t, ann).query(api.money.balances, { tripId });
    expect(balances).toMatchObject([{ net: 0 }]);
    expect(await as(t, ann).query(api.money.listSettlements, { tripId })).toHaveLength(1);
    await t.finishAllScheduledFunctions(vi.runAllTimers);
  });

  test("trips pass to whoever has been on them longest; a solo trip goes", async () => {
    const t = newTest();
    const ann = await newMember(t, "ann");
    const ben = await newMember(t, "ben");
    const cat = await newMember(t, "cat");
    const shared = await trip(t, ann, "Kyoto");
    const solo = await trip(t, ann, "Alone");
    await addMembers(t, shared, ben);
    vi.advanceTimersByTime(1000);
    await addMembers(t, shared, cat);
    const { token } = await as(t, ann).mutation(api.invites.create, { tripId: shared, expiresInDays: 7, maxUses: 5 });
    expect((await as(t, ann).query(api.account.deletionPreview, {}))!.handed_over).toMatchObject([
      { name: "Kyoto", to: "Ben" },
    ]);
    expect(await leave(t, ann, "ann")).toBe("ok");
    expect(await as(t, ben).query(api.trips.members, { tripId: shared })).toMatchObject([
      { handle: "ben", role: "organizer" },
      { handle: "cat", role: "member" },
    ]);
    expect(await as(t, ben).query(api.trips.get, { tripId: solo })).toBeNull();
    const dee = await newMember(t, "dee");
    expect((await as(t, dee).mutation(api.invites.accept, { token: token! })).status).toBe("revoked");
    await t.finishAllScheduledFunctions(vi.runAllTimers);
  });

  test("everything they made goes, and no row anywhere still points at them", async () => {
    const t = newTest();
    const ann = await newMember(t, "ann");
    const ben = await newMember(t, "ben");
    const mod = await newMember(t, "mod", { moderator: true });
    const tripId = await trip(t, ann, "Kyoto");
    const other = await trip(t, ann, "Oslo");
    await addMembers(t, tripId, ben);
    const post = async (who: Id<"users">, body: string) =>
      (await as(t, who).mutation(api.posts.create, {
        tripId,
        body,
        audience: "public",
        photos: [{ imageId: await newUpload(t, who, "post"), alt: "" }],
      })).postId!;
    const anns = await post(ann, "Ann's");
    for (let i = 0; i < 9; i++) await as(t, ben).mutation(api.posts.create, { tripId, body: `Ben ${i}` });
    await post(ben, "Ben's");
    await newUpload(t, ben, "post");
    await as(t, ben).mutation(api.profiles.setAvatar, { imageId: await newUpload(t, ben, "avatar") });
    for (let i = 0; i < 4; i++) await as(t, ben).mutation(api.comments.add, { postId: anns, body: `c${i}` });
    await as(t, ben).mutation(api.comments.react, { postId: anns, kind: "wow", on: true });
    await as(t, ann).mutation(api.comments.react, { postId: anns, kind: "wow", on: true });
    await as(t, ben).mutation(api.messages.send, { handle: "ann", body: "Hi" });
    await as(t, ann).mutation(api.messages.send, { handle: "ben", body: "Hello" });
    await as(t, ben).mutation(api.social.follow, { profileId: ann });
    await as(t, ann).mutation(api.social.follow, { profileId: ben });
    await as(t, ann).mutation(api.social.mute, { profileId: ben });
    await as(t, ben).mutation(api.social.block, { profileId: mod });
    await as(t, ben).mutation(api.posts.report, { postId: anns, reason: "spam" });
    await as(t, ann).mutation(api.profiles.report, { profileId: ben, reason: "spam" });
    await as(t, ben).mutation(api.joinRequests.ask, { tripId: other });
    await t.run((ctx) => ctx.runMutation(components.emailCode.challenges.recordOwner, { email: "ben@example.com", userId: ben }));

    expect(await leave(t, ben, "ben")).toBe("ok");
    // Gone from view at once, before the purge runs.
    expect(await as(t, ann).query(api.profiles.byHandle, { handle: "ben" })).toBeNull();
    expect((await as(t, ann).query(api.posts.tripPosts, { tripId })).map((p) => p.body)).toEqual(["Ann's"]);
    await t.finishAllScheduledFunctions(vi.runAllTimers);

    // Other people's alerts keep a bare id until they're swept at 90 days,
    // and stop showing.
    expect(await as(t, ann).query(api.notifications.list, {})).toEqual([]);
    for (const table of Object.keys(schema.tables) as TableNames[]) {
      if (table === "notifications") continue;
      const rows = await t.run((ctx) => ctx.db.query(table).collect());
      // A report on a profile keeps what it was about: an id that leads nowhere.
      const linked = rows.map((row) => ("targetId" in row ? { ...row, targetId: null } : row));
      expect(JSON.stringify(linked), table).not.toContain(ben);
    }
    expect(await as(t, ann).query(api.posts.get, { postId: anns })).toMatchObject({
      comment_count: 0,
      reactions: { wow: 1 },
    });
    // Ann's photo is the only file left.
    expect(await t.run((ctx) => ctx.db.system.query("_storage").collect())).toHaveLength(1);
    expect(await t.run((ctx) => ctx.runQuery(components.emailCode.challenges.emailOf, { userId: ben }))).toBeNull();
    // Moderators keep the reports, unnamed.
    expect(await as(t, mod).query(api.reports.list, { open: true })).toMatchObject([
      { reporter_handle: null, author_handle: "ann" },
      { reporter_handle: "ann", author_handle: null, target_state: "deleted" },
    ]);
  });
});

describe("exporting your data", () => {
  test("has your own words and money, and nobody else's private things", async () => {
    const t = newTest();
    const ann = await newMember(t, "ann");
    const ben = await newMember(t, "ben");
    const cat = await newMember(t, "cat");
    const tripId = await trip(t, ann, "Kyoto");
    await addMembers(t, tripId, ben, cat);
    const spend = (payerId: Id<"users">, description: string, memberIds: Id<"users">[]) =>
      as(t, payerId).mutation(api.money.createExpense, {
        tripId, payerId, description, amount: 1000, split: "equal", memberIds,
      });
    await spend(ann, "Shared ramen", [ann, ben]);
    await spend(ann, "Not Ben's", [ann, cat]);
    await as(t, ben).mutation(api.posts.create, { tripId, body: "Ben's note" });
    await as(t, ann).mutation(api.posts.create, { tripId, body: "Ann's note" });
    await as(t, ann).mutation(api.messages.send, { handle: "cat", body: "About Ben" });
    await as(t, ann).mutation(api.messages.send, { handle: "ben", body: "Hello Ben" });
    const data = await as(t, ben).query(api.account.exportMine, {});
    expect(data).toMatchObject({
      account: { email: "ben@example.com", handle: "ben" },
      trips: [{ name: "Kyoto", expenses: [{ description: "Shared ramen", your_share_minor_units: 500, paid_by: "ann" }] }],
      posts: [{ text: "Ben's note" }],
      conversations: [{ with: "ann", messages: [{ from: "them", text: "Hello Ben" }] }],
    });
    const text = JSON.stringify(data);
    for (const secret of ["Not Ben's", "Ann's note", "About Ben", "ann@example.com"]) expect(text).not.toContain(secret);
    expect(await t.query(api.account.exportMine, {})).toBeNull();
  });
});

describe("the daily cap on sign-in codes", () => {
  test("strangers run out before the people already here do", async () => {
    const t = newTest();
    const start = (email: string) =>
      t.run((ctx) => ctx.runMutation(components.emailCode.challenges.start, { email }));
    await t.run((ctx) => ctx.runMutation(components.emailCode.challenges.recordOwner, { email: "ann@example.com", userId: "u1" }));
    for (let i = 0; i < 100; i++) expect((await start(`s${i}@example.com`)).ok).toBe(true);
    expect(await start("one-more@example.com")).toMatchObject({ ok: false, error: "rate_limited" });
    expect((await start("ann@example.com")).ok).toBe(true);
    vi.advanceTimersByTime(24 * 3600 * 1000);
    expect((await start("one-more@example.com")).ok).toBe(true);
  });
});
