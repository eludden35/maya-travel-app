import { describe, expect, test } from "vitest";

import { api } from "./_generated/api";
import { as, newMember, newTest, newUser } from "./test.setup";

describe("follows", () => {
  test("follow, count, unfollow", async () => {
    const t = newTest();
    const ann = await newMember(t, "ann");
    const ben = await newMember(t, "ben");
    expect(await as(t, ann).mutation(api.social.follow, { profileId: ben })).toBe("ok");
    expect(await as(t, ann).mutation(api.social.follow, { profileId: ben })).toBe("already_following");
    expect(await as(t, ann).mutation(api.social.follow, { profileId: ann })).toBe("cannot_self_follow");
    expect(await as(t, ann).mutation(api.social.follow, { profileId: "garbage" })).toBe("profile_not_found");
    expect(await t.query(api.social.followCounts, { profileId: ben })).toEqual({ followers: 1, following: 0 });
    expect(await t.query(api.social.isFollowing, { followerId: ann, followeeId: ben })).toBe(true);
    expect(await as(t, ann).mutation(api.social.unfollow, { profileId: ben })).toBe("ok");
    expect(await t.query(api.social.followCounts, { profileId: ben })).toEqual({ followers: 0, following: 0 });
    expect(await t.mutation(api.social.follow, { profileId: ben })).toBe("unauthorized");
  });

  test("someone without a profile can't follow or be followed", async () => {
    const t = newTest();
    const ann = await newMember(t, "ann");
    const fresh = await newUser(t, "fresh@example.com");
    expect(await as(t, fresh).mutation(api.social.follow, { profileId: ann })).toBe("profile_not_found");
    expect(await as(t, ann).mutation(api.social.follow, { profileId: fresh })).toBe("profile_not_found");
  });
});

describe("blocks and mutes", () => {
  test("a block removes follows both ways and stops new ones", async () => {
    const t = newTest();
    const ann = await newMember(t, "ann");
    const ben = await newMember(t, "ben");
    await as(t, ann).mutation(api.social.follow, { profileId: ben });
    await as(t, ben).mutation(api.social.follow, { profileId: ann });
    expect(await as(t, ann).mutation(api.social.block, { profileId: ben })).toBe("ok");
    expect(await as(t, ann).mutation(api.social.block, { profileId: ben })).toBe("already_blocking");
    expect(await t.query(api.social.followCounts, { profileId: ann })).toEqual({ followers: 0, following: 0 });
    expect(await as(t, ben).mutation(api.social.follow, { profileId: ann })).toBe("unavailable");
    expect(await as(t, ann).mutation(api.social.follow, { profileId: ben })).toBe("unavailable");
  });

  test("only the blocker knows: the blocked party reads nothing", async () => {
    const t = newTest();
    const ann = await newMember(t, "ann");
    const ben = await newMember(t, "ben");
    await as(t, ann).mutation(api.social.block, { profileId: ben });
    expect(await as(t, ann).query(api.social.isBlocking, { profileId: ben })).toBe(true);
    expect(await as(t, ann).query(api.social.myBlockedIds, {})).toEqual([ben]);
    expect(await as(t, ben).query(api.social.isBlocking, { profileId: ann })).toBe(false);
    expect(await as(t, ben).query(api.social.myBlockedIds, {})).toEqual([]);
    expect(await as(t, ann).mutation(api.social.unblock, { profileId: ben })).toBe("ok");
    expect(await as(t, ann).query(api.social.isBlocking, { profileId: ben })).toBe(false);
  });

  test("mute and unmute", async () => {
    const t = newTest();
    const ann = await newMember(t, "ann");
    const ben = await newMember(t, "ben");
    expect(await as(t, ann).mutation(api.social.mute, { profileId: ann })).toBe("cannot_self_mute");
    expect(await as(t, ann).mutation(api.social.mute, { profileId: ben })).toBe("ok");
    expect(await as(t, ann).mutation(api.social.mute, { profileId: ben })).toBe("already_muting");
    expect(await as(t, ann).mutation(api.social.unmute, { profileId: ben })).toBe("ok");
  });
});
