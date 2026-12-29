import { describe, expect, test } from "vitest";

import { api } from "./_generated/api";
import type { Id } from "./_generated/dataModel";
import { addMembers, as, newMember, newPlace, newTest, newUpload, type Test } from "./test.setup";

/** Ann organizes; Ben is on the trip; Fay follows Ann; Sam is a stranger. */
async function setup(t: Test, visibility: "private" | "unlisted" | "public" = "private") {
  const [ann, ben, fay, sam] = [
    await newMember(t, "ann"),
    await newMember(t, "ben"),
    await newMember(t, "fay"),
    await newMember(t, "sam"),
  ];
  const { tripId } = await as(t, ann).mutation(api.trips.create, {
    name: "Kyoto",
    currency: "USD",
    visibility,
    placeId: await newPlace(t),
  });
  await addMembers(t, tripId!, ben);
  await as(t, fay).mutation(api.social.follow, { profileId: ann });
  return { ann, ben, fay, sam, tripId: tripId! };
}

async function send(
  t: Test,
  author: Id<"users">,
  tripId: string,
  audience: "trip" | "followers" | "public",
  body = "Dawn",
) {
  const imageId = await newUpload(t, author, "post");
  const sent = await as(t, author).mutation(api.posts.create, {
    tripId,
    body,
    audience,
    photos: [{ imageId, alt: " A gate " }],
  });
  await new Promise((resolve) => setTimeout(resolve, 2));
  return sent;
}

const sees = async (t: Test, who: Id<"users">, postId: string) =>
  (await as(t, who).query(api.posts.get, { postId })) !== null;

describe("who sees a postcard", () => {
  test("trip: members only", async () => {
    const t = newTest();
    const { ann, ben, fay, sam, tripId } = await setup(t, "public");
    const { postId } = await send(t, ann, tripId, "trip");
    expect(await sees(t, ben, postId!)).toBe(true);
    expect(await sees(t, fay, postId!)).toBe(false);
    expect(await sees(t, sam, postId!)).toBe(false);
    expect(await t.query(api.posts.get, { postId: postId! })).toBeNull();
  });

  test("followers: also the author's followers, without a private trip's name", async () => {
    const t = newTest();
    const { ann, ben, fay, sam, tripId } = await setup(t);
    const { postId } = await send(t, ann, tripId, "followers");
    const forFay = await as(t, fay).query(api.posts.get, { postId: postId! });
    expect(forFay).toMatchObject({ body: "Dawn", trip: null, photos: [{ alt: "A gate", width: 4 }] });
    expect(JSON.stringify(forFay)).not.toContain("Kyoto");
    expect(await as(t, ben).query(api.posts.get, { postId: postId! })).toMatchObject({
      trip: { name: "Kyoto", member_count: 2 },
    });
    expect(await sees(t, sam, postId!)).toBe(false);
  });

  test("public: anyone signed in, only on a public trip, and only while it is", async () => {
    const t = newTest();
    const { ann, sam, tripId } = await setup(t, "public");
    const { postId } = await send(t, ann, tripId, "public");
    expect(await sees(t, sam, postId!)).toBe(true);
    expect(await t.query(api.posts.get, { postId: postId! })).toBeNull();
    for (const visibility of ["private", "unlisted"] as const) {
      await as(t, ann).mutation(api.trips.update, { tripId, name: "Kyoto", visibility });
      expect(await sees(t, sam, postId!)).toBe(false);
      expect((await send(t, ann, tripId, "public")).status).toBe("trip_not_public");
    }
  });

  test("a block, either way, ends it for outsiders but not on the trip itself", async () => {
    const t = newTest();
    const { ann, ben, sam, tripId } = await setup(t, "public");
    const { postId } = await send(t, ann, tripId, "public");
    await as(t, sam).mutation(api.social.block, { profileId: ann });
    await as(t, ann).mutation(api.social.block, { profileId: ben });
    expect(await sees(t, sam, postId!)).toBe(false);
    expect(await sees(t, ben, postId!)).toBe(true);
    // But the feed keeps blocked people out everywhere.
    expect((await as(t, ben).query(api.posts.feed, {})).posts).toEqual([]);
  });

  test("three reports hide it; dismissing one brings it back; taking it down is final", async () => {
    const t = newTest();
    const { ann, ben, fay, sam, tripId } = await setup(t, "public");
    const mod = await newMember(t, "mod", { moderator: true });
    const { postId } = await send(t, ann, tripId, "public");
    for (const who of [ben, fay]) {
      await as(t, who).mutation(api.posts.report, { postId: postId!, reason: "spam" });
    }
    const pat = await newMember(t, "pat");
    expect(await sees(t, pat, postId!)).toBe(true);
    await as(t, sam).mutation(api.posts.report, { postId: postId!, reason: "spam" });
    expect(await sees(t, pat, postId!)).toBe(false);
    expect(await as(t, ann).query(api.posts.get, { postId: postId! })).toMatchObject({
      under_review: true,
      taken_down: false,
    });
    const [first, second] = await as(t, mod).query(api.reports.list, { open: true });
    expect(first).toMatchObject({ target_state: "hidden", photos: [{ alt: "A gate" }] });
    await as(t, mod).mutation(api.reports.decide, { reportId: first!.id, decision: "dismiss" });
    expect(await sees(t, pat, postId!)).toBe(true);
    await as(t, mod).mutation(api.reports.decide, { reportId: second!.id, decision: "resolve" });
    expect(await sees(t, pat, postId!)).toBe(false);
    expect(await as(t, ann).query(api.posts.get, { postId: postId! })).toMatchObject({
      under_review: false,
      taken_down: true,
    });
    expect(await as(t, mod).query(api.reports.countOpen, {})).toBe(0);
  });
});

describe("sending a postcard", () => {
  test("captions are up to 220 characters, photos up to ten, all the sender's own", async () => {
    const t = newTest();
    const { ann, ben, tripId } = await setup(t);
    const photo = async (who = ann) => ({ imageId: await newUpload(t, who, "post"), alt: "" });
    const create = async (body: string, photos: { imageId: string; alt: string }[]) =>
      (await as(t, ann).mutation(api.posts.create, { tripId, body, photos })).status;
    expect(await create("x".repeat(221), [await photo()])).toBe("invalid_body");
    expect(await create("hi", await Promise.all(Array.from({ length: 11 }, () => photo())))).toBe("too_many_photos");
    expect(await create("hi", [{ ...(await photo()), alt: "x".repeat(251) }])).toBe("invalid_alt");
    const mine = await photo();
    expect(await create("hi", [mine, await photo(ben)])).toBe("invalid_photo");
    // The refusal didn't use up the good one.
    expect(await create("hi", [mine])).toBe("ok");
    expect(await create("hi", [mine])).toBe("invalid_photo");
  });

  test("deleting a post, or its trip, deletes the photos", async () => {
    const t = newTest();
    const { ann, tripId } = await setup(t);
    const { postId } = await send(t, ann, tripId, "trip");
    await as(t, ann).mutation(api.posts.remove, { postId: postId! });
    expect(await t.run((ctx) => ctx.db.system.query("_storage").collect())).toEqual([]);
    await send(t, ann, tripId, "trip");
    await as(t, ann).mutation(api.trips.setCover, { tripId, imageId: await newUpload(t, ann, "cover") });
    expect(await as(t, ann).mutation(api.trips.remove, { tripId })).toBe("ok");
    expect(await t.run((ctx) => ctx.db.system.query("_storage").collect())).toEqual([]);
  });
});

describe("the feed", () => {
  test("mixes trips and follows, newest first, without mutes, and pages through all of it", async () => {
    const t = newTest();
    const { ann, ben, fay, sam, tripId } = await setup(t, "public");
    for (let i = 0; i < 4; i++) {
      await send(t, ann, tripId, "followers", `a${i}`);
      await send(t, ben, tripId, "public", `b${i}`);
    }
    const bodies = async (who: Id<"users">, before: number | null = null) =>
      await as(t, who).query(api.posts.feed, { before, limit: 3 });
    // Fay follows Ann only; Sam follows nobody and is on no trip.
    expect((await bodies(fay)).posts.map((p) => p.body)).toEqual(["a3", "a2", "a1"]);
    expect((await bodies(sam)).posts).toEqual([]);

    const seen: string[] = [];
    let cursor: number | null = null;
    do {
      const page: { posts: { body: string }[]; next: number | null } = await bodies(ann, cursor);
      seen.push(...page.posts.map((p) => p.body));
      cursor = page.next;
    } while (cursor !== null);
    expect(seen).toEqual(["b3", "a3", "b2", "a2", "b1", "a1", "b0", "a0"]);

    await as(t, ann).mutation(api.social.mute, { profileId: ben });
    expect((await as(t, ann).query(api.posts.feed, {})).posts.map((p) => p.body)).toEqual(["a3", "a2", "a1", "a0"]);
  });

  test("a profile shows what its visitor may see", async () => {
    const t = newTest();
    const { ann, ben, fay, sam, tripId } = await setup(t, "public");
    for (const audience of ["trip", "followers", "public"] as const) await send(t, ann, tripId, audience, audience);
    const on = async (who: Id<"users">) =>
      (await as(t, who).query(api.posts.byAuthor, { profileId: ann })).map((p) => p.body);
    expect(await on(ben)).toEqual(["public", "followers", "trip"]);
    expect(await on(fay)).toEqual(["public", "followers"]);
    expect(await on(sam)).toEqual(["public"]);
    // The public trip's own page shows outsiders the same.
    expect((await as(t, sam).query(api.posts.tripPosts, { tripId })).map((p) => p.body)).toEqual(["public"]);
  });
});

describe("covers, profiles and trips under review", () => {
  test("only the organizer sets the cover", async () => {
    const t = newTest();
    const { ann, ben, sam, tripId } = await setup(t, "public");
    const cover = async (who: Id<"users">) =>
      as(t, who).mutation(api.trips.setCover, { tripId, imageId: await newUpload(t, who, "cover") });
    expect(await cover(ben)).toBe("forbidden");
    expect(await cover(sam)).toBe("not_found");
    expect(await cover(ann)).toBe("ok");
    expect((await as(t, sam).query(api.trips.get, { tripId }))!.cover_url).not.toBeNull();
  });

  test("taking down a trip makes it private; taking down a profile clears its photo and bio", async () => {
    const t = newTest();
    const { ann, sam, tripId } = await setup(t, "public");
    const mod = await newMember(t, "mod", { moderator: true });
    await as(t, ann).mutation(api.profiles.setAvatar, { imageId: await newUpload(t, ann, "avatar") });
    await as(t, ann).mutation(api.profiles.update, { bio: "Rude" });
    expect(await as(t, ann).mutation(api.trips.report, { tripId, reason: "spam" })).toBe("own_post");
    expect(await as(t, sam).mutation(api.trips.report, { tripId, reason: "spam" })).toBe("ok");
    expect(await as(t, sam).mutation(api.profiles.report, { profileId: ann, reason: "hate" })).toBe("ok");
    for (const { id } of await as(t, mod).query(api.reports.list, { open: true })) {
      expect(await as(t, mod).mutation(api.reports.decide, { reportId: id, decision: "resolve" })).toBe("ok");
    }
    expect(await as(t, sam).query(api.trips.get, { tripId })).toBeNull();
    expect(await as(t, sam).query(api.profiles.byHandle, { handle: "ann" })).toMatchObject({
      bio: null,
      avatar_url: null,
      relation: { reportedByMe: true },
    });
  });
});

describe("the itinerary", () => {
  test("any member keeps it, in order; nobody else sees it, even on a public trip", async () => {
    const t = newTest();
    const { ann, ben, sam, tripId } = await setup(t, "public");
    const save = (who: Id<"users">, moment: object) =>
      as(t, who).mutation(api.moments.save, { tripId, title: "x", ...moment });
    expect(await save(sam, {})).toBe("not_found");
    expect(await save(ann, { title: " " })).toBe("invalid_title");
    expect(await save(ann, { date: "2027-02-30" })).toBe("invalid_date");
    expect(await save(ann, { date: "2027-02-20", time: "25:00" })).toBe("invalid_time");
    expect(await save(ann, { time: "09:00" })).toBe("invalid_time");
    expect(await save(ann, { title: "Someday" })).toBe("ok");
    expect(await save(ben, { title: "Late", date: "2027-02-20", time: "21:00" })).toBe("ok");
    expect(await save(ann, { title: "All day", date: "2027-02-20" })).toBe("ok");
    expect(await save(ann, { title: "Early", date: "2027-02-20", time: "08:00" })).toBe("ok");
    const list = await as(t, ben).query(api.moments.list, { tripId });
    expect(list.map((m) => m.title)).toEqual(["Early", "Late", "All day", "Someday"]);
    expect(await as(t, sam).query(api.moments.list, { tripId })).toEqual([]);

    const early = list[0]!.id;
    const imageId = await newUpload(t, ann, "post");
    const { postId } = await as(t, ann).mutation(api.posts.create, {
      tripId,
      body: "Up",
      momentId: early,
      photos: [{ imageId, alt: "" }],
    });
    expect((await as(t, ben).query(api.posts.get, { postId: postId! }))!.moment).toBe("Early");
    expect(await as(t, sam).mutation(api.moments.remove, { tripId, momentId: early })).toBe("not_found");
    expect(await as(t, ben).mutation(api.moments.remove, { tripId, momentId: early })).toBe("ok");
    expect((await as(t, ben).query(api.posts.get, { postId: postId! }))!.moment).toBeNull();
  });

  test("a moment belongs to one trip", async () => {
    const t = newTest();
    const { ann, tripId } = await setup(t);
    await as(t, ann).mutation(api.moments.save, { tripId, title: "Mine" });
    const [moment] = await as(t, ann).query(api.moments.list, { tripId });
    const other = (await as(t, ann).mutation(api.trips.create, { name: "Oslo", currency: "USD" })).tripId!;
    expect(
      await as(t, ann).mutation(api.moments.save, { tripId: other, momentId: moment!.id, title: "Stolen" }),
    ).toBe("moment_not_found");
    expect(
      (await as(t, ann).mutation(api.posts.create, { tripId: other, body: "x", momentId: moment!.id })).status,
    ).toBe("invalid_moment");
  });
});
