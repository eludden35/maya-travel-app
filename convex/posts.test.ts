import { describe, expect, test } from "vitest";

import { api } from "./_generated/api";
import type { Id } from "./_generated/dataModel";
import { as, newMember, newTest, type Test } from "./test.setup";

async function setup(t: Test) {
  const olivia = await newMember(t, "olivia");
  const mia = await newMember(t, "mia");
  const stranger = await newMember(t, "stranger");
  const mod = await newMember(t, "mod", { moderator: true });
  const { tripId } = await as(t, olivia).mutation(api.trips.create, { name: "Kyoto", currency: "USD" });
  await t.run((ctx) =>
    ctx.db.insert("tripMembers", { tripId: tripId as Id<"trips">, userId: mia, role: "member", joinedAt: Date.now() }),
  );
  return { olivia, mia, stranger, mod, tripId: tripId! };
}

describe("trip posts", () => {
  test("members post and read; strangers and visitors see nothing", async () => {
    const t = newTest();
    const { olivia, mia, stranger, tripId } = await setup(t);
    expect((await as(t, stranger).mutation(api.posts.create, { tripId, body: "hi" })).status).toBe("not_found");
    const posted = await as(t, mia).mutation(api.posts.create, { tripId, body: "\r\n  Temples at dawn \n" });
    expect(posted.status).toBe("ok");
    const posts = await as(t, olivia).query(api.posts.tripPosts, { tripId });
    expect(posts).toMatchObject([
      { body: "Temples at dawn", author_handle: "mia", is_own: false, taken_down: false, reported_by_me: false },
    ]);
    expect(await as(t, stranger).query(api.posts.tripPosts, { tripId })).toEqual([]);
    expect(await t.query(api.posts.tripPosts, { tripId })).toEqual([]);
  });

  test("bodies are 1-2000 characters; tabs and newlines are fine, other control characters aren't", async () => {
    const t = newTest();
    const { mia, tripId } = await setup(t);
    for (const body of ["   ", "x".repeat(2001), "bell\u0007"]) {
      expect((await as(t, mia).mutation(api.posts.create, { tripId, body })).status).toBe("invalid_body");
    }
    expect((await as(t, mia).mutation(api.posts.create, { tripId, body: "a\tb\nc" })).status).toBe("ok");
  });

  test("ten posts an hour", async () => {
    const t = newTest();
    const { mia, tripId } = await setup(t);
    for (let i = 0; i < 10; i++) {
      expect((await as(t, mia).mutation(api.posts.create, { tripId, body: `p${i}` })).status).toBe("ok");
    }
    expect((await as(t, mia).mutation(api.posts.create, { tripId, body: "p11" })).status).toBe("rate_limited");
  });

  test("pages go back in time with `before`", async () => {
    const t = newTest();
    const { mia, tripId } = await setup(t);
    for (let i = 0; i < 5; i++) {
      await as(t, mia).mutation(api.posts.create, { tripId, body: `p${i}` });
      await new Promise((resolve) => setTimeout(resolve, 2));
    }
    const first = await as(t, mia).query(api.posts.tripPosts, { tripId, limit: 2 });
    expect(first.map((p) => p.body)).toEqual(["p4", "p3"]);
    const next = await as(t, mia).query(api.posts.tripPosts, { tripId, limit: 2, before: first[1]!.id });
    expect(next.map((p) => p.body)).toEqual(["p2", "p1"]);
  });

  test("only the author deletes", async () => {
    const t = newTest();
    const { olivia, mia, stranger, tripId } = await setup(t);
    const { postId } = await as(t, mia).mutation(api.posts.create, { tripId, body: "mine" });
    expect(await as(t, olivia).mutation(api.posts.remove, { postId: postId! })).toBe("forbidden");
    expect(await as(t, stranger).mutation(api.posts.remove, { postId: postId! })).toBe("not_found");
    expect(await as(t, mia).mutation(api.posts.remove, { postId: postId! })).toBe("ok");
    expect(await as(t, mia).query(api.posts.tripPosts, { tripId })).toEqual([]);
  });
});

describe("reports", () => {
  test("a member reports another's post once; never their own", async () => {
    const t = newTest();
    const { olivia, mia, stranger, tripId } = await setup(t);
    const { postId } = await as(t, mia).mutation(api.posts.create, { tripId, body: "rude" });
    const report = (who: Id<"users">, reason = "harassment", note?: string) =>
      as(t, who).mutation(api.posts.report, { postId: postId!, reason, note });
    expect(await report(mia)).toBe("own_post");
    expect(await report(stranger)).toBe("not_found");
    expect(await report(olivia, "boring")).toBe("invalid_reason");
    expect(await report(olivia, "harassment", "n".repeat(501))).toBe("invalid_note");
    expect(await report(olivia, "harassment", "  not ok ")).toBe("ok");
    expect(await report(olivia)).toBe("already_reported");
    const posts = await as(t, olivia).query(api.posts.tripPosts, { tripId });
    expect(posts[0]!.reported_by_me).toBe(true);
  });

  test("only moderators see the queue and the count; to others reports don't exist", async () => {
    const t = newTest();
    const { olivia, mia, mod, tripId } = await setup(t);
    const { postId } = await as(t, mia).mutation(api.posts.create, { tripId, body: "rude" });
    await as(t, olivia).mutation(api.posts.report, { postId: postId!, reason: "spam" });
    expect(await as(t, olivia).query(api.posts.listReports, { open: true })).toEqual([]);
    expect(await as(t, olivia).query(api.posts.countOpenReports, {})).toBe(0);
    expect(await as(t, mod).query(api.posts.countOpenReports, {})).toBe(1);
    const [row] = await as(t, mod).query(api.posts.listReports, { open: true });
    expect(row).toMatchObject({
      reason: "spam",
      status: "open",
      target_state: "up",
      reported_text: "rude",
      trip_name: "Kyoto",
      author_handle: "mia",
      reporter_handle: "olivia",
      decided_by_handle: null,
    });
    expect(
      await as(t, olivia).mutation(api.posts.decideReport, { reportId: row!.id, decision: "resolve" }),
    ).toBe("not_found");
  });

  test("resolving takes the post down for everyone but its author and closes every open report", async () => {
    const t = newTest();
    const { olivia, mia, mod, tripId } = await setup(t);
    const dave = await newMember(t, "dave");
    await t.run((ctx) =>
      ctx.db.insert("tripMembers", { tripId: tripId as Id<"trips">, userId: dave, role: "member", joinedAt: Date.now() }),
    );
    const { postId } = await as(t, mia).mutation(api.posts.create, { tripId, body: "rude" });
    await as(t, olivia).mutation(api.posts.report, { postId: postId!, reason: "harassment" });
    await as(t, dave).mutation(api.posts.report, { postId: postId!, reason: "hate" });
    const [first] = await as(t, mod).query(api.posts.listReports, { open: true });
    expect(
      await as(t, mod).mutation(api.posts.decideReport, { reportId: first!.id, decision: "resolve", note: "gone" }),
    ).toBe("ok");
    expect(await as(t, mod).query(api.posts.countOpenReports, {})).toBe(0);
    expect(await as(t, olivia).query(api.posts.tripPosts, { tripId })).toEqual([]);
    expect(await as(t, mia).query(api.posts.tripPosts, { tripId })).toMatchObject([{ taken_down: true, is_own: true }]);
    expect(
      await as(t, mod).mutation(api.posts.decideReport, { reportId: first!.id, decision: "dismiss" }),
    ).toBe("already_decided");
    const decided = await as(t, mod).query(api.posts.listReports, { open: false });
    expect(decided).toHaveLength(2);
    expect(decided[0]).toMatchObject({ status: "resolved", decided_by_handle: "mod", target_state: "taken_down" });
  });

  test("a reporter never reads who decided or the decision note", async () => {
    const t = newTest();
    const { olivia, mia, mod, tripId } = await setup(t);
    const { postId } = await as(t, mia).mutation(api.posts.create, { tripId, body: "x" });
    await as(t, olivia).mutation(api.posts.report, { postId: postId!, reason: "other" });
    const [row] = await as(t, mod).query(api.posts.listReports, { open: true });
    await as(t, mod).mutation(api.posts.decideReport, { reportId: row!.id, decision: "dismiss", note: "fine" });
    // No public function returns reports to a non-moderator at all.
    expect(await as(t, olivia).query(api.posts.listReports, { open: false })).toEqual([]);
  });
});
