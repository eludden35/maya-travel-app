import { describe, expect, test } from "vitest";

import { api } from "./_generated/api";
import type { Id } from "./_generated/dataModel";
import { addMembers, as, newMember, newPlace, newTest, type Test } from "./test.setup";

/** Ann's public trip with a public post; Ben is on the trip, Sam isn't. */
async function setup(t: Test) {
  const ann = await newMember(t, "ann");
  const ben = await newMember(t, "ben");
  const sam = await newMember(t, "sam");
  const { tripId } = await as(t, ann).mutation(api.trips.create, {
    name: "Kyoto",
    currency: "USD",
    visibility: "public", placeId: await newPlace(t),
  });
  await addMembers(t, tripId!, ben);
  const post = async (audience: "trip" | "public") =>
    (await as(t, ann).mutation(api.posts.create, { tripId: tripId!, body: "Dawn", audience })).postId!;
  return { ann, ben, sam, open: await post("public"), closed: await post("trip") };
}

const say = (t: Test, who: Id<"users">, postId: string, body = "Lovely") =>
  as(t, who).mutation(api.comments.add, { postId, body });
const read = async (t: Test, who: Id<"users">, postId: string) =>
  as(t, who).query(api.comments.list, { postId });
const count = async (t: Test, who: Id<"users">, postId: string) =>
  (await as(t, who).query(api.posts.get, { postId }))!.comment_count;

describe("comments", () => {
  test("whoever sees a post can comment on it; nobody else can, or can read them", async () => {
    const t = newTest();
    const { ann, ben, sam, open, closed } = await setup(t);
    expect(await say(t, sam, open)).toBe("ok");
    expect(await say(t, ben, closed)).toBe("ok");
    expect(await say(t, sam, closed)).toBe("not_found");
    expect(await read(t, sam, closed)).toEqual([]);
    expect(await t.query(api.comments.list, { postId: open })).toEqual([]);
    expect(await t.mutation(api.comments.add, { postId: open, body: "x" })).toBe("unauthorized");
    expect(await say(t, sam, open, " ")).toBe("invalid_body");
    expect(await say(t, sam, open, "x".repeat(501))).toBe("invalid_body");
    expect(await count(t, ann, open)).toBe(1);
  });

  test("a block ends commenting and reacting, and hides what was said", async () => {
    const t = newTest();
    const { ann, ben, sam, open, closed } = await setup(t);
    await say(t, sam, open, "From Sam");
    await say(t, ann, open, "From Ann");
    await as(t, ben).mutation(api.social.block, { profileId: sam });
    expect((await read(t, ben, open)).map((c) => c.body)).toEqual(["From Ann"]);
    expect((await read(t, sam, open)).map((c) => c.body)).toEqual(["From Sam", "From Ann"]);
    // Ben is on the trip, so he still sees Ann's post after she blocks him.
    await as(t, ann).mutation(api.social.block, { profileId: ben });
    expect(await say(t, ben, closed)).toBe("not_found");
    expect(await as(t, ben).mutation(api.comments.react, { postId: closed, kind: "wow", on: true })).toBe("not_found");
  });

  test("its writer or the post's author deletes a comment", async () => {
    const t = newTest();
    const { ann, ben, sam, open } = await setup(t);
    await say(t, sam, open, "one");
    await say(t, sam, open, "two");
    const [one, two] = await read(t, ann, open);
    const remove = (who: Id<"users">, commentId: string) =>
      as(t, who).mutation(api.comments.remove, { commentId });
    expect(await remove(ben, one!.id)).toBe("forbidden");
    expect(await remove(sam, one!.id)).toBe("ok");
    expect(await remove(ann, two!.id)).toBe("ok");
    expect(await count(t, ann, open)).toBe(0);
  });

  test("reports hide and take down a comment, and the count follows", async () => {
    const t = newTest();
    const { ann, ben, sam, open } = await setup(t);
    const mod = await newMember(t, "mod", { moderator: true });
    const pat = await newMember(t, "pat");
    await say(t, sam, open, "rude");
    const [comment] = await read(t, ann, open);
    const report = (who: Id<"users">) =>
      as(t, who).mutation(api.comments.report, { commentId: comment!.id, reason: "harassment" });
    expect(await report(sam)).toBe("own_post");
    for (const who of [ann, ben, pat]) expect(await report(who)).toBe("ok");
    expect(await read(t, ann, open)).toEqual([]);
    expect(await count(t, ann, open)).toBe(0);
    expect(await read(t, sam, open)).toMatchObject([{ under_review: true, taken_down: false }]);

    const [row, next] = await as(t, mod).query(api.reports.list, { open: true });
    expect(row).toMatchObject({ target_type: "comment", reported_text: "rude", target_state: "hidden" });
    await as(t, mod).mutation(api.reports.decide, { reportId: row!.id, decision: "dismiss" });
    expect(await count(t, ann, open)).toBe(1);
    await as(t, mod).mutation(api.reports.decide, { reportId: next!.id, decision: "resolve" });
    expect(await count(t, ann, open)).toBe(0);
    expect(await read(t, sam, open)).toMatchObject([{ under_review: false, taken_down: true }]);
    expect(await as(t, sam).mutation(api.comments.remove, { commentId: comment!.id })).toBe("ok");
    expect(await count(t, ann, open)).toBe(0);
  });
});

describe("reactions", () => {
  test("one of each kind per person, counted, and undone", async () => {
    const t = newTest();
    const { ann, sam, open, closed } = await setup(t);
    const react = (who: Id<"users">, kind: string, on = true, postId = open) =>
      as(t, who).mutation(api.comments.react, { postId, kind, on });
    expect(await react(sam, "wow")).toBe("ok");
    expect(await react(sam, "wow")).toBe("ok");
    expect(await react(sam, "save")).toBe("ok");
    expect(await react(ann, "wow")).toBe("ok");
    expect(await react(sam, "angry")).toBe("not_found");
    expect(await react(sam, "wow", true, closed)).toBe("not_found");
    expect(await as(t, sam).query(api.posts.get, { postId: open })).toMatchObject({
      reactions: { join: 0, save: 1, wow: 2 },
      my_reactions: expect.arrayContaining(["wow", "save"]),
    });
    expect((await as(t, sam).query(api.posts.saved, {})).map((p) => p.id)).toEqual([open]);
    expect(await react(sam, "save", false)).toBe("ok");
    expect(await react(sam, "save", false)).toBe("ok");
    expect(await as(t, sam).query(api.posts.saved, {})).toEqual([]);
  });

  test("a saved post that's out of reach now isn't listed", async () => {
    const t = newTest();
    const { ann, sam, open } = await setup(t);
    await as(t, sam).mutation(api.comments.react, { postId: open, kind: "save", on: true });
    await as(t, ann).mutation(api.social.block, { profileId: sam });
    expect(await as(t, sam).query(api.posts.saved, {})).toEqual([]);
  });

  test("deleting a post takes its comments and reactions with it", async () => {
    const t = newTest();
    const { ann, sam, open } = await setup(t);
    await say(t, sam, open);
    await as(t, sam).mutation(api.comments.react, { postId: open, kind: "join", on: true });
    await as(t, ann).mutation(api.posts.remove, { postId: open });
    const left = await t.run(async (ctx) => [
      ...(await ctx.db.query("comments").collect()),
      ...(await ctx.db.query("reactions").collect()),
    ]);
    expect(left).toEqual([]);
  });
});
