import { describe, expect, test } from "vitest";

import { api, components, internal } from "./_generated/api";
import type { Id } from "./_generated/dataModel";
import { allowlist, as, newMember, newTest, newUser, type Test } from "./test.setup";

const TOS = "v1.0-2026-04-19";

function onboard(t: Test, userId: Id<"users">, extra: Record<string, unknown> = {}) {
  return as(t, userId).mutation(api.profiles.completeOnboarding, {
    handle: "  Wanderer ",
    displayName: "  Wanda  ",
    tosVersion: TOS,
    ip: "203.0.113.0",
    userAgent: "Mozilla/5.0",
    ...extra,
  });
}

async function liveInvite(t: Test, organizerEmail: string) {
  const organizer = await newMember(t, "organizer");
  await t.run((ctx) => ctx.db.patch(organizer, { email: organizerEmail }));
  const { tripId } = await as(t, organizer).mutation(api.trips.create, { name: "Trip", currency: "USD" });
  const { token } = await as(t, organizer).mutation(api.invites.create, {
    tripId: tripId!,
    expiresInDays: 7,
    maxUses: 5,
  });
  return { organizer, tripId: tripId!, token: token! };
}

describe("email-code sign-in (emailCode component)", () => {
  test("a code is 6 digits, works once, and only for its address", async () => {
    const t = newTest();
    const started = await t.mutation(components.emailCode.challenges.start, { email: " Ann@Example.com " });
    expect(started).toMatchObject({ ok: true, email: "ann@example.com" });
    const code = (started as { code: string }).code;
    expect(code).toMatch(/^\d{6}$/);

    expect(
      await t.mutation(components.emailCode.challenges.verify, { email: "bob@example.com", code }),
    ).toEqual({ ok: false, error: "code_invalid" });
    expect(
      await t.mutation(components.emailCode.challenges.verify, { email: "ann@example.com", code }),
    ).toEqual({ ok: true, email: "ann@example.com", ownerId: null });
    expect(
      await t.mutation(components.emailCode.challenges.verify, { email: "ann@example.com", code }),
    ).toEqual({ ok: false, error: "code_invalid" });
  });

  test("five wrong guesses burn the code", async () => {
    const t = newTest();
    const started = (await t.mutation(components.emailCode.challenges.start, {
      email: "ann@example.com",
    })) as { code: string };
    const wrong = started.code === "000000" ? "111111" : "000000";
    for (let i = 0; i < 5; i++) {
      await t.mutation(components.emailCode.challenges.verify, { email: "ann@example.com", code: wrong });
    }
    expect(
      await t.mutation(components.emailCode.challenges.verify, {
        email: "ann@example.com",
        code: started.code,
      }),
    ).toEqual({ ok: false, error: "code_invalid" });
  });

  test("a new code replaces the old one; five sends per 15 minutes", async () => {
    const t = newTest();
    const first = (await t.mutation(components.emailCode.challenges.start, { email: "a@b.co" })) as {
      code: string;
    };
    const second = (await t.mutation(components.emailCode.challenges.start, { email: "a@b.co" })) as {
      code: string;
    };
    if (first.code !== second.code) {
      expect(
        await t.mutation(components.emailCode.challenges.verify, { email: "a@b.co", code: first.code }),
      ).toEqual({ ok: false, error: "code_invalid" });
    }
    for (let i = 0; i < 3; i++) {
      await t.mutation(components.emailCode.challenges.start, { email: "a@b.co" });
    }
    expect(await t.mutation(components.emailCode.challenges.start, { email: "a@b.co" })).toMatchObject({
      ok: false,
      error: "rate_limited",
    });
  });

  test("an expired code is refused", async () => {
    const t = newTest();
    const started = (await t.mutation(components.emailCode.challenges.start, { email: "a@b.co" })) as {
      code: string;
    };
    const realNow = Date.now;
    Date.now = () => realNow() + 11 * 60 * 1000;
    try {
      expect(
        await t.mutation(components.emailCode.challenges.verify, { email: "a@b.co", code: started.code }),
      ).toEqual({ ok: false, error: "code_invalid" });
    } finally {
      Date.now = realNow;
    }
  });

  test("not an address: invalid_email", async () => {
    const t = newTest();
    expect(await t.mutation(components.emailCode.challenges.start, { email: "nope" })).toEqual({
      ok: false,
      error: "invalid_email",
    });
  });
});

describe("onboarding", () => {
  test("signed out: unauthorized; no allow-list entry and no invite: invite_required", async () => {
    const t = newTest();
    expect(await t.mutation(api.profiles.completeOnboarding, { handle: "x", displayName: "x", tosVersion: TOS })).toBe(
      "unauthorized",
    );
    const user = await newUser(t, "someone@example.com");
    expect(await as(t, user).query(api.profiles.canCompleteOnboarding, {})).toBe(false);
    expect(await onboard(t, user)).toBe("invite_required");
  });

  test("ONBOARDING_ALLOWLIST: listed addresses and domains onboard, others do not", async () => {
    const before = process.env.ONBOARDING_ALLOWLIST;
    process.env.ONBOARDING_ALLOWLIST = " Lonzo@Example.com , @friends.test ,";
    try {
      const t = newTest();
      const listed = await newUser(t, "lonzo@example.com");
      const byDomain = await newUser(t, "sam@friends.test");
      const other = await newUser(t, "pat@example.com");
      expect(await as(t, listed).query(api.profiles.canCompleteOnboarding, {})).toBe(true);
      expect(await as(t, byDomain).query(api.profiles.canCompleteOnboarding, {})).toBe(true);
      expect(await as(t, other).query(api.profiles.canCompleteOnboarding, {})).toBe(false);
      expect(await onboard(t, listed)).toBe("ok");
      expect(await onboard(t, other)).toBe("invite_required");
    } finally {
      if (before === undefined) delete process.env.ONBOARDING_ALLOWLIST;
      else process.env.ONBOARDING_ALLOWLIST = before;
    }
  });

  test("an allow-listed address onboards: profile and terms in one step", async () => {
    const t = newTest();
    await allowlist(t, "@example.com");
    const user = await newUser(t, "wanda@example.com");
    expect(await as(t, user).query(api.profiles.canCompleteOnboarding, {})).toBe(true);
    expect(await onboard(t, user)).toBe("ok");
    expect(await as(t, user).query(api.profiles.me, {})).toMatchObject({
      handle: "wanderer",
      display_name: "Wanda",
      is_moderator: false,
      is_discoverable: true,
    });
    expect(await as(t, user).query(api.tos.hasAccepted, { version: TOS })).toBe(true);
    expect(await onboard(t, user)).toBe("already_onboarded");
  });

  test.each([
    [{ handle: "ab" }, "invalid_handle"],
    [{ handle: "has space" }, "invalid_handle"],
    [{ displayName: "   " }, "invalid_display_name"],
    [{ displayName: "x".repeat(51) }, "invalid_display_name"],
    [{ tosVersion: "latest" }, "invalid_tos_version"],
  ])("refuses %j with %s", async (patch, status) => {
    const t = newTest();
    await allowlist(t, "*");
    const user = await newUser(t, "a@example.com");
    expect(await onboard(t, user, patch)).toBe(status);
  });

  test("handles are unique, case-insensitively", async () => {
    const t = newTest();
    await allowlist(t, "*");
    await newMember(t, "wanderer");
    const user = await newUser(t, "b@example.com");
    expect(await onboard(t, user, { handle: "WANDERER" })).toBe("handle_taken");
  });

  test("handle_create allows five attempts an hour", async () => {
    const t = newTest();
    await allowlist(t, "*");
    await newMember(t, "taken");
    const user = await newUser(t, "c@example.com");
    for (let i = 0; i < 5; i++) {
      expect(await onboard(t, user, { handle: "taken" })).toBe("handle_taken");
    }
    expect(await onboard(t, user, { handle: "free" })).toBe("rate_limited");
  });

  test("a live invite from an allow-listed organizer lets a new account in and joins the trip", async () => {
    const t = newTest();
    await allowlist(t, "founder@jettison.app");
    const { tripId, token } = await liveInvite(t, "founder@jettison.app");
    const guest = await newUser(t, "guest@elsewhere.com");
    expect(await as(t, guest).query(api.profiles.canCompleteOnboarding, { inviteToken: token })).toBe(true);
    expect(await onboard(t, guest, { inviteToken: token })).toBe("ok");
    expect(await as(t, guest).query(api.trips.get, { tripId })).not.toBeNull();
  });

  test("an invite from an organizer who isn't allow-listed doesn't chain new accounts in", async () => {
    const t = newTest();
    const { token } = await liveInvite(t, "member@elsewhere.com");
    const guest = await newUser(t, "guest@elsewhere.com");
    expect(await as(t, guest).query(api.profiles.canCompleteOnboarding, { inviteToken: token })).toBe(false);
    expect(await onboard(t, guest, { inviteToken: token })).toBe("invite_required");
    expect(await as(t, guest).query(api.invites.canInviteNewAccounts, {})).toBe(false);
  });
});

describe("profiles", () => {
  test("a person changes their name, bio and discoverability only", async () => {
    const t = newTest();
    const ann = await newMember(t, "ann");
    expect(await as(t, ann).mutation(api.profiles.update, { displayName: " " })).toBe("invalid_display_name");
    expect(await as(t, ann).mutation(api.profiles.update, { bio: "b".repeat(501) })).toBe("invalid_bio");
    expect(
      await as(t, ann).mutation(api.profiles.update, { displayName: "Annie", bio: " hi ", isDiscoverable: false }),
    ).toBe("ok");
    expect(await as(t, ann).query(api.profiles.me, {})).toMatchObject({
      handle: "ann",
      display_name: "Annie",
      bio: "hi",
      is_discoverable: false,
      is_moderator: false,
    });
    expect(await t.mutation(api.profiles.update, { displayName: "x" })).toBe("unauthorized");
  });

  test("people to follow: discoverable, not me, not blocked either way", async () => {
    const t = newTest();
    const me = await newMember(t, "me");
    const blockedByMe = await newMember(t, "blockedbyme");
    const blockedMe = await newMember(t, "blockedme");
    await newMember(t, "hidden", { discoverable: false });
    const friend = await newMember(t, "friend");
    await t.run(async (ctx) => {
      await ctx.db.insert("blocks", { blockerId: blockedMe, blockedId: me });
      await ctx.db.insert("follows", { followerId: me, followeeId: friend });
    });
    const list = await as(t, me).query(api.profiles.listDiscoverable, {
      limit: 10,
      excludeIds: [blockedByMe],
    });
    expect(list.map((p) => [p.handle, p.isFollowing])).toEqual([["friend", true]]);
  });
});

describe("seed", () => {
  test("seeds once, and a seeded address signs in as its seeded user", async () => {
    const t = newTest();
    expect(await t.mutation(internal.seed.run, {})).toBe("ok");
    expect(await t.mutation(internal.seed.run, {})).toMatch(/^skipped/);
    const alice = await t.run(async (ctx) =>
      ctx.db.query("users").withIndex("by_email", (q) => q.eq("email", "alice@example.com")).unique(),
    );
    const { code } = (await t.mutation(components.emailCode.challenges.start, {
      email: "alice@example.com",
    })) as { code: string };
    expect(
      await t.mutation(components.emailCode.challenges.verify, { email: "alice@example.com", code }),
    ).toEqual({ ok: true, email: "alice@example.com", ownerId: alice!._id });
    const trips = await as(t, alice!._id).query(api.trips.listMine, {});
    expect(trips.map((trip) => trip.name)).toEqual([
      "Amalfi coast reunion",
      "Joshua Tree climbing",
      "Lisbon long weekend",
    ]);
    const balances = await as(t, alice!._id).query(api.money.balances, { tripId: trips[0]!.id });
    expect(balances.reduce((sum, b) => sum + b.net, 0)).toBe(0);
  });
});
