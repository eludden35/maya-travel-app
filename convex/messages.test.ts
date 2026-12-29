import { describe, expect, test } from "vitest";

import { api } from "./_generated/api";
import type { Id } from "./_generated/dataModel";
import { addMembers, as, newMember, newTest, newUser, type Test } from "./test.setup";

const send = (t: Test, who: Id<"users">, handle: string, body = "Hi", tripId?: string) =>
  as(t, who).mutation(api.messages.send, { handle, body, tripId });
const thread = (t: Test, who: Id<"users">, handle: string, before?: string) =>
  as(t, who).query(api.messages.thread, { handle, before });
const inbox = (t: Test, who: Id<"users">) => as(t, who).query(api.messages.inbox, {});

describe("direct messages", () => {
  test("two people write, read and count; nobody else sees any of it", async () => {
    const t = newTest();
    const ann = await newMember(t, "ann");
    const ben = await newMember(t, "ben");
    const mod = await newMember(t, "mod", { moderator: true });
    expect(await send(t, ann, "ben", "One")).toBe("ok");
    expect(await send(t, ann, "BEN", "Two")).toBe("ok");
    expect(await inbox(t, ben)).toMatchObject([
      { person: { handle: "ann" }, last: "Two", last_is_own: false, unread: 2 },
    ]);
    expect((await as(t, ben).query(api.notifications.unread, {})).messages).toBe(2);
    await as(t, ben).mutation(api.messages.markRead, { handle: "ann" });
    expect((await as(t, ben).query(api.notifications.unread, {})).messages).toBe(0);
    expect((await thread(t, ben, "ann"))!.messages.map((m) => [m.body, m.is_own])).toEqual([
      ["One", false],
      ["Two", false],
    ]);
    // The moderator's own thread with Ann is empty; there's no way into theirs.
    expect((await thread(t, mod, "ann"))!.messages).toEqual([]);
    expect(await inbox(t, mod)).toEqual([]);
    expect(await t.query(api.messages.thread, { handle: "ann" })).toBeNull();
    expect(await t.run((ctx) => ctx.db.query("conversations").collect())).toHaveLength(1);
  });

  test("only to someone who exists, isn't you, and with something to say", async () => {
    const t = newTest();
    const ann = await newMember(t, "ann");
    await newMember(t, "ben");
    expect(await send(t, ann, "nobody")).toBe("not_found");
    expect(await send(t, ann, "ann")).toBe("not_found");
    expect(await send(t, ann, "ben", "  ")).toBe("invalid_body");
    expect(await send(t, ann, "ben", "x".repeat(2001))).toBe("invalid_body");
    const carol = await newUser(t, "carol@example.com");
    expect(await send(t, carol, "ben")).toBe("unauthorized");
    expect(await thread(t, carol, "ben")).toBeNull();
  });

  test("a block, either way, stops new messages; without a history it looks like nobody's there", async () => {
    const t = newTest();
    const ann = await newMember(t, "ann");
    const ben = await newMember(t, "ben");
    const cat = await newMember(t, "cat");
    await send(t, ann, "ben", "Before");
    await as(t, ben).mutation(api.social.block, { profileId: ann });
    await as(t, cat).mutation(api.social.block, { profileId: ann });
    expect(await send(t, ann, "ben")).toBe("unavailable");
    expect(await send(t, ben, "ann")).toBe("unavailable");
    expect(await thread(t, ann, "ben")).toMatchObject({ can_write: false, messages: [{ body: "Before" }] });
    expect(await thread(t, ann, "cat")).toBeNull();
    expect((await as(t, ann).query(api.messages.suggestions, {})).map((p) => p.handle)).toEqual([]);
  });

  test("a message can be about a trip they share, and names no other", async () => {
    const t = newTest();
    const ann = await newMember(t, "ann");
    const ben = await newMember(t, "ben");
    const make = async (name: string) =>
      (await as(t, ann).mutation(api.trips.create, { name, currency: "USD" })).tripId!;
    const shared = await make("Kyoto");
    const secret = await make("Surprise party");
    await addMembers(t, shared, ben);
    expect(await send(t, ann, "ben", "x", secret)).toBe("invalid_trip");
    expect(await send(t, ann, "ben", "x", shared)).toBe("ok");
    const seen = (await thread(t, ben, "ann"))!;
    expect(seen.messages[0]!.trip).toEqual({ id: shared, name: "Kyoto" });
    expect(seen.shared_trips.map((trip) => trip.name)).toEqual(["Kyoto"]);
    // Off the trip, off the label.
    expect(await as(t, ben).mutation(api.trips.leave, { tripId: shared })).toBe("ok");
    expect((await thread(t, ben, "ann"))!.messages[0]!.trip).toBeNull();
  });

  test("older messages page back", async () => {
    const t = newTest();
    const ann = await newMember(t, "ann");
    await newMember(t, "ben");
    for (let i = 0; i < 60; i++) await send(t, ann, "ben", `m${i}`);
    const latest = (await thread(t, ann, "ben"))!;
    expect(latest.messages).toHaveLength(50);
    expect(latest.messages.at(-1)!.body).toBe("m59");
    expect(latest.has_older).toBe(true);
    const older = (await thread(t, ann, "ben", latest.messages[0]!.id))!;
    expect(older.messages.map((m) => m.body)).toEqual(Array.from({ length: 10 }, (_, i) => `m${i}`));
    expect(older.has_older).toBe(false);
  });

  test("the sender unsends; the reader reports; a takedown hides it from the reader", async () => {
    const t = newTest();
    const ann = await newMember(t, "ann");
    const ben = await newMember(t, "ben");
    const cat = await newMember(t, "cat");
    const mod = await newMember(t, "mod", { moderator: true });
    await send(t, ann, "ben", "rude");
    await send(t, ann, "ben", "oops");
    const [rude, oops] = (await thread(t, ben, "ann"))!.messages;
    const remove = (who: Id<"users">) => as(t, who).mutation(api.messages.remove, { messageId: oops!.id });
    expect(await remove(ben)).toBe("not_found");
    expect(await remove(ann)).toBe("ok");
    const report = (who: Id<"users">) =>
      as(t, who).mutation(api.messages.report, { messageId: rude!.id, reason: "harassment" });
    expect(await report(cat)).toBe("not_found");
    expect(await report(ann)).toBe("own_post");
    expect(await report(ben)).toBe("ok");
    const [row] = await as(t, mod).query(api.reports.list, { open: true });
    expect(row).toMatchObject({ target_type: "message", reported_text: "rude", target_state: "up", trip_name: null });
    await as(t, mod).mutation(api.reports.decide, { reportId: row!.id, decision: "resolve" });
    expect((await thread(t, ben, "ann"))!.messages).toEqual([]);
    expect(await inbox(t, ben)).toEqual([]);
    expect((await thread(t, ann, "ben"))!.messages).toMatchObject([{ body: "rude", taken_down: true }]);
  });
});
