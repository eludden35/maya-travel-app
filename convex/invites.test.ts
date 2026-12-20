import { describe, expect, test } from "vitest";

import { api } from "./_generated/api";
import type { Id } from "./_generated/dataModel";
import { as, newMember, newTest, type Test } from "./test.setup";

async function setup(t: Test) {
  const olivia = await newMember(t, "olivia");
  const mia = await newMember(t, "mia");
  const guest = await newMember(t, "guest");
  const { tripId } = await as(t, olivia).mutation(api.trips.create, {
    name: "Oaxaca",
    currency: "MXN",
    startDate: "2027-01-02",
    endDate: "2027-01-09",
  });
  await t.run((ctx) =>
    ctx.db.insert("tripMembers", {
      tripId: tripId as Id<"trips">,
      userId: mia,
      role: "member",
      joinedAt: Date.now(),
    }),
  );
  return { olivia, mia, guest, tripId: tripId! };
}

describe("invite links", () => {
  test("only the organizer makes, sees and revokes links", async () => {
    const t = newTest();
    const { olivia, mia, guest, tripId } = await setup(t);
    const settings = { tripId, expiresInDays: 7, maxUses: 3 };
    expect((await as(t, guest).mutation(api.invites.create, settings)).status).toBe("not_found");
    expect((await as(t, mia).mutation(api.invites.create, settings)).status).toBe("forbidden");
    const made = await as(t, olivia).mutation(api.invites.create, settings);
    expect(made.status).toBe("ok");
    expect(made.token).toMatch(/^[A-Za-z0-9_-]{22}$/);

    expect(await as(t, mia).query(api.invites.newest, { tripId })).toBeNull();
    const newest = await as(t, olivia).query(api.invites.newest, { tripId });
    expect(newest).toMatchObject({ token: made.token, max_uses: 3, uses: 0, revoked_at: null });

    expect(await as(t, mia).mutation(api.invites.revoke, { inviteId: newest!.id })).toBe("forbidden");
    expect(await as(t, guest).mutation(api.invites.revoke, { inviteId: newest!.id })).toBe("not_found");
    expect(await as(t, olivia).mutation(api.invites.revoke, { inviteId: newest!.id })).toBe("ok");
    expect((await as(t, guest).mutation(api.invites.accept, { token: made.token! })).status).toBe(
      "revoked",
    );
  });

  test.each([
    [{ expiresInDays: 0 }, "invalid_expiry"],
    [{ expiresInDays: 31 }, "invalid_expiry"],
    [{ maxUses: 0 }, "invalid_max_uses"],
    [{ maxUses: 51 }, "invalid_max_uses"],
  ])("refuses %j", async (patch, status) => {
    const t = newTest();
    const { olivia, tripId } = await setup(t);
    expect(
      (await as(t, olivia).mutation(api.invites.create, { tripId, expiresInDays: 7, maxUses: 3, ...patch }))
        .status,
    ).toBe(status);
  });

  test("a new link revokes the old one", async () => {
    const t = newTest();
    const { olivia, guest, tripId } = await setup(t);
    const first = await as(t, olivia).mutation(api.invites.create, { tripId, expiresInDays: 1, maxUses: 1 });
    await as(t, olivia).mutation(api.invites.create, { tripId, expiresInDays: 1, maxUses: 1 });
    expect((await as(t, guest).mutation(api.invites.accept, { token: first.token! })).status).toBe(
      "revoked",
    );
  });

  test("accepting joins once and counts a use; a full link stops", async () => {
    const t = newTest();
    const { olivia, guest, tripId } = await setup(t);
    const { token } = await as(t, olivia).mutation(api.invites.create, { tripId, expiresInDays: 7, maxUses: 1 });
    expect(await as(t, guest).mutation(api.invites.accept, { token: token! })).toEqual({ status: "ok", tripId });
    expect(await as(t, guest).mutation(api.invites.accept, { token: token! })).toEqual({
      status: "already_member",
      tripId,
    });
    const another = await newMember(t, "another");
    expect((await as(t, another).mutation(api.invites.accept, { token: token! })).status).toBe("full");
  });

  test("an expired link is expired; a made-up token is invalid", async () => {
    const t = newTest();
    const { olivia, guest, tripId } = await setup(t);
    const { token } = await as(t, olivia).mutation(api.invites.create, { tripId, expiresInDays: 1, maxUses: 5 });
    const realNow = Date.now;
    Date.now = () => realNow() + 2 * 86_400_000;
    try {
      expect((await as(t, guest).mutation(api.invites.accept, { token: token! })).status).toBe("expired");
    } finally {
      Date.now = realNow;
    }
    expect((await as(t, guest).mutation(api.invites.accept, { token: "x".repeat(22) })).status).toBe(
      "invalid",
    );
  });

  test("someone blocked with anyone on the trip sees nothing and can't join", async () => {
    const t = newTest();
    const { olivia, mia, guest, tripId } = await setup(t);
    const { token } = await as(t, olivia).mutation(api.invites.create, { tripId, expiresInDays: 7, maxUses: 5 });
    await t.run((ctx) => ctx.db.insert("blocks", { blockerId: mia, blockedId: guest }));
    expect(await as(t, guest).query(api.invites.preview, { token: token! })).toBeNull();
    expect((await as(t, guest).mutation(api.invites.accept, { token: token! })).status).toBe("invalid");
  });

  test("the preview shows trip, dates, organizer and count; the trip id only to members", async () => {
    const t = newTest();
    const { olivia, mia, tripId } = await setup(t);
    const { token } = await as(t, olivia).mutation(api.invites.create, { tripId, expiresInDays: 7, maxUses: 5 });
    const forVisitor = await t.query(api.invites.preview, { token: token! });
    expect(forVisitor).toEqual({
      trip_id: null,
      trip_name: "Oaxaca",
      start_date: "2027-01-02",
      end_date: "2027-01-09",
      organizer_display_name: "Olivia",
      member_count: 2,
    });
    expect((await as(t, mia).query(api.invites.preview, { token: token! }))?.trip_id).toBe(tripId);
  });
});
