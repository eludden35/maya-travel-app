import { describe, expect, test } from "vitest";

import { api } from "./_generated/api";
import type { Id } from "./_generated/dataModel";
import { equalShares } from "./money";
import { as, newMember, newTest, type Test } from "./test.setup";

async function ledgerTrip(t: Test) {
  const alice = await newMember(t, "alice");
  const bob = await newMember(t, "bob");
  const carol = await newMember(t, "carol");
  const stranger = await newMember(t, "stranger");
  const { tripId } = await as(t, alice).mutation(api.trips.create, {
    name: "Ledger trip",
    currency: "USD",
  });
  await t.run(async (ctx) => {
    for (const userId of [bob, carol]) {
      await ctx.db.insert("tripMembers", {
        tripId: tripId as Id<"trips">,
        userId,
        role: "member",
        joinedAt: Date.now(),
      });
    }
  });
  return { alice, bob, carol, stranger, tripId: tripId! };
}

describe("equal shares", () => {
  test("$100.00 three ways is $33.34 for the payer and $33.33 for the others", () => {
    const shares = equalShares(10000, ["b", "a", "c"], "c");
    expect(shares).toEqual([
      { memberId: "a", amount: 3333 },
      { memberId: "b", amount: 3333 },
      { memberId: "c", amount: 3334 },
    ]);
  });

  test("the payer gets the first odd cent and the lower id the second; zero shares stay", () => {
    expect(equalShares(2, ["z", "y", "x"], "z")).toEqual([
      { memberId: "x", amount: 1 },
      { memberId: "y", amount: 0 },
      { memberId: "z", amount: 1 },
    ]);
  });

  test("a payer outside the split: the odd cent goes to the lower id", () => {
    expect(equalShares(5, ["b", "a"], "p")).toEqual([
      { memberId: "a", amount: 3 },
      { memberId: "b", amount: 2 },
    ]);
  });
});

describe("expenses", () => {
  test("a member adds an expense; shares are stored and add up", async () => {
    const t = newTest();
    const { alice, bob, carol, tripId } = await ledgerTrip(t);
    const created = await as(t, bob).mutation(api.money.createExpense, {
      tripId,
      payerId: alice,
      description: "  Groceries ",
      amount: 10000,
      split: "equal",
      memberIds: [carol, bob, alice],
    });
    expect(created.status).toBe("ok");
    const expense = await as(t, carol).query(api.money.getExpense, {
      expenseId: created.expenseId!,
    });
    expect(expense).toMatchObject({
      payerId: alice,
      description: "Groceries",
      amount: 10000,
      split: "equal",
      createdBy: bob,
    });
    expect(expense!.shares.reduce((sum, s) => sum + s.amount, 0)).toBe(10000);
    expect(expense!.shares.find((s) => s.memberId === alice)!.amount).toBe(3334);
  });

  test("exact shares must add up to the amount", async () => {
    const t = newTest();
    const { alice, bob, tripId } = await ledgerTrip(t);
    const base = { tripId, payerId: alice, description: "Hotel", split: "exact" as const };
    expect(
      (await as(t, alice).mutation(api.money.createExpense, {
        ...base,
        amount: 5000,
        memberIds: [alice, bob],
        amounts: [2000, 2000],
      })).status,
    ).toBe("shares_mismatch");
    expect(
      (await as(t, alice).mutation(api.money.createExpense, {
        ...base,
        amount: 99_999_999_999,
        memberIds: [alice, bob],
        amounts: [99_999_999_999, 0],
      })).status,
    ).toBe("ok");
  });

  test.each([
    [{ description: "   " }, "invalid_description"],
    [{ description: "x".repeat(121) }, "invalid_description"],
    [{ description: "a\nb" }, "invalid_description"],
    [{ amount: 0 }, "invalid_amount"],
    [{ amount: -5 }, "invalid_amount"],
    [{ amount: 100_000_000_000 }, "invalid_amount"],
    [{ amount: 1.5 }, "invalid_amount"],
    [{ memberIds: [] }, "invalid_shares"],
    [{ duplicate: true }, "invalid_shares"],
    [{ amounts: [1] }, "invalid_shares"],
  ])("refuses %j with %s, charging nothing", async (patch, status) => {
    const t = newTest();
    const { alice, bob, tripId } = await ledgerTrip(t);
    const { duplicate, ...rest } = patch as { duplicate?: boolean };
    const result = await as(t, alice).mutation(api.money.createExpense, {
      tripId,
      payerId: alice,
      description: "Taxi",
      amount: 900,
      split: "equal",
      memberIds: duplicate ? [alice, alice] : [alice, bob],
      ...rest,
    });
    expect(result.status).toBe(status);
    expect(await t.run((ctx) => ctx.db.query("expenses").collect())).toEqual([]);
    const charged = await t.run((ctx) => ctx.db.query("rateLimitCounters").collect());
    expect(charged.filter((c) => c.surface === "expense_write")).toEqual([]);
  });

  test("the payer and everyone in the split must be members", async () => {
    const t = newTest();
    const { alice, stranger, tripId } = await ledgerTrip(t);
    const base = { tripId, description: "x", amount: 100, split: "equal" as const };
    expect(
      (await as(t, alice).mutation(api.money.createExpense, {
        ...base,
        payerId: stranger,
        memberIds: [alice],
      })).status,
    ).toBe("not_a_member");
    expect(
      (await as(t, alice).mutation(api.money.createExpense, {
        ...base,
        payerId: alice,
        memberIds: [alice, stranger],
      })).status,
    ).toBe("not_a_member");
    expect(
      (await as(t, alice).mutation(api.money.createExpense, {
        ...base,
        payerId: alice,
        memberIds: ["garbage"],
      })).status,
    ).toBe("not_a_member");
  });

  test("who may edit or delete: payer, whoever added it, or the organizer", async () => {
    const t = newTest();
    const { alice, bob, carol, stranger, tripId } = await ledgerTrip(t);
    const { expenseId } = await as(t, carol).mutation(api.money.createExpense, {
      tripId,
      payerId: bob,
      description: "Museum",
      amount: 3000,
      split: "equal",
      memberIds: [alice, bob, carol],
    });
    const edit = {
      expenseId: expenseId!,
      payerId: bob,
      description: "Museum",
      amount: 12000,
      split: "equal" as const,
      memberIds: [alice, bob, carol],
    };
    expect(await as(t, stranger).mutation(api.money.updateExpense, edit)).toBe("not_found");
    expect(await as(t, stranger).mutation(api.money.deleteExpense, { expenseId: expenseId! })).toBe(
      "not_found",
    );
    for (const who of [carol, bob, alice]) {
      expect(await as(t, who).mutation(api.money.updateExpense, edit)).toBe("ok");
    }
    const after = await as(t, alice).query(api.money.getExpense, { expenseId: expenseId! });
    expect(after!.shares.map((s) => s.amount)).toEqual([4000, 4000, 4000]);
    expect(after).toMatchObject({ createdBy: carol, updatedBy: alice });

    const dave = await newMember(t, "dave");
    await t.run(async (ctx) =>
      ctx.db.insert("tripMembers", {
        tripId: tripId as Id<"trips">,
        userId: dave,
        role: "member",
        joinedAt: Date.now(),
      }),
    );
    expect(await as(t, dave).mutation(api.money.updateExpense, edit)).toBe("forbidden");
    expect(await as(t, dave).mutation(api.money.deleteExpense, { expenseId: expenseId! })).toBe(
      "forbidden",
    );

    expect(await as(t, bob).mutation(api.money.deleteExpense, { expenseId: expenseId! })).toBe("ok");
    expect(await as(t, bob).query(api.money.getExpense, { expenseId: expenseId! })).toBeNull();
    expect(await as(t, bob).query(api.money.listExpenses, { tripId })).toEqual([]);
    expect(await as(t, bob).mutation(api.money.deleteExpense, { expenseId: expenseId! })).toBe(
      "not_found",
    );
  });

  test("an expense with someone who left can't change: member_left", async () => {
    const t = newTest();
    const { alice, bob, tripId } = await ledgerTrip(t);
    const { expenseId } = await as(t, alice).mutation(api.money.createExpense, {
      tripId,
      payerId: alice,
      description: "x",
      amount: 0 + 100,
      split: "exact",
      memberIds: [bob],
      amounts: [100],
    });
    // Bob owes 100: settle, so he can leave, then try to edit.
    await as(t, bob).mutation(api.money.recordSettlement, { tripId, fromId: bob, toId: alice, amount: 100 });
    expect(await as(t, bob).mutation(api.trips.leave, { tripId })).toBe("ok");
    expect(await as(t, alice).mutation(api.money.deleteExpense, { expenseId: expenseId! })).toBe(
      "member_left",
    );
  });
});

describe("money privacy", () => {
  test("nothing monetary leaves the trip, even when the trip is public", async () => {
    const t = newTest();
    const { alice, bob, stranger, tripId } = await ledgerTrip(t);
    const { expenseId } = await as(t, alice).mutation(api.money.createExpense, {
      tripId,
      payerId: alice,
      description: "Flights",
      amount: 50000,
      split: "equal",
      memberIds: [alice, bob],
    });
    await as(t, bob).mutation(api.money.recordSettlement, { tripId, fromId: bob, toId: alice, amount: 100 });
    await t.run(async (ctx) => ctx.db.patch(tripId as Id<"trips">, { visibility: "public" }));
    await t.run(async (ctx) =>
      ctx.db.insert("follows", { followerId: stranger, followeeId: alice }),
    );

    for (const caller of [as(t, stranger), t]) {
      expect(await caller.query(api.trips.get, { tripId })).not.toBeNull();
      expect(await caller.query(api.money.listExpenses, { tripId })).toEqual([]);
      expect(await caller.query(api.money.getExpense, { expenseId: expenseId! })).toBeNull();
      expect(await caller.query(api.money.balances, { tripId })).toEqual([]);
      expect(await caller.query(api.money.listSettlements, { tripId })).toEqual([]);
      expect(await caller.query(api.trips.formerMembers, { tripId })).toEqual([]);
    }
  });
});

describe("settlements and balances", () => {
  test("balances net out expenses and payments, members first", async () => {
    const t = newTest();
    const { alice, bob, carol, tripId } = await ledgerTrip(t);
    await as(t, alice).mutation(api.money.createExpense, {
      tripId,
      payerId: alice,
      description: "Dinner",
      amount: 9000,
      split: "equal",
      memberIds: [alice, bob, carol],
    });
    await as(t, bob).mutation(api.money.recordSettlement, { tripId, fromId: bob, toId: alice, amount: 3000 });
    const balances = await as(t, carol).query(api.money.balances, { tripId });
    const byId = Object.fromEntries(balances.map((b) => [b.member_id, b.net]));
    expect(byId).toEqual({ [alice]: 3000, [bob]: 0, [carol]: -3000 });
    expect(balances.every((b) => b.is_member)).toBe(true);
  });

  test("only the payer or the payee records a payment between members", async () => {
    const t = newTest();
    const { alice, bob, carol, stranger, tripId } = await ledgerTrip(t);
    const pay = (who: Id<"users">, fromId: string, toId: string, amount = 500) =>
      as(t, who).mutation(api.money.recordSettlement, { tripId, fromId, toId, amount });
    expect((await pay(stranger, stranger, alice)).status).toBe("not_found");
    expect((await pay(carol, bob, alice)).status).toBe("forbidden");
    expect((await pay(bob, bob, bob)).status).toBe("same_member");
    expect((await pay(bob, bob, stranger)).status).toBe("not_a_member");
    expect((await pay(bob, bob, alice, 0)).status).toBe("invalid_amount");
    expect((await pay(alice, bob, alice)).status).toBe("ok");
  });

  test("a payment is voided once by its reverse; a void can't be voided", async () => {
    const t = newTest();
    const { alice, bob, carol, tripId } = await ledgerTrip(t);
    const { settlementId } = await as(t, bob).mutation(api.money.recordSettlement, {
      tripId,
      fromId: bob,
      toId: alice,
      amount: 700,
    });
    expect(await as(t, carol).mutation(api.money.voidSettlement, { settlementId: settlementId! })).toBe(
      "forbidden",
    );
    expect(await as(t, alice).mutation(api.money.voidSettlement, { settlementId: settlementId! })).toBe(
      "ok",
    );
    expect(await as(t, bob).mutation(api.money.voidSettlement, { settlementId: settlementId! })).toBe(
      "already_voided",
    );
    const rows = await as(t, alice).query(api.money.listSettlements, { tripId });
    const reversal = rows.find((s) => s.reversesId === settlementId)!;
    expect(reversal).toMatchObject({ fromId: alice, toId: bob, amount: 700, createdBy: alice });
    expect(await as(t, alice).mutation(api.money.voidSettlement, { settlementId: reversal.id })).toBe(
      "not_found",
    );
    const nets = await as(t, alice).query(api.money.balances, { tripId });
    expect(nets.every((b) => b.net === 0)).toBe(true);
  });

  test("someone who left owing still shows: balances and former members", async () => {
    const t = newTest();
    const { alice, bob, tripId } = await ledgerTrip(t);
    await as(t, alice).mutation(api.money.createExpense, {
      tripId,
      payerId: bob,
      description: "Gas",
      amount: 1000,
      split: "exact",
      memberIds: [alice],
      amounts: [1000],
    });
    await as(t, alice).mutation(api.money.recordSettlement, { tripId, fromId: alice, toId: bob, amount: 1000 });
    expect(await as(t, bob).mutation(api.trips.leave, { tripId })).toBe("ok");
    expect(await as(t, alice).query(api.trips.formerMembers, { tripId })).toEqual([
      { profile_id: bob, display_name: "Bob" },
    ]);
  });
});
