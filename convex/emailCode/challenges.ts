import { v } from "convex/values";

import { mutation, query } from "./_generated/server";

/** A code works for 10 minutes (OWASP ASVS v5 6.5.5: at most 10). */
export const CODE_TTL_MS = 10 * 60 * 1000;
/** Wrong guesses allowed on one code before it is burned. */
export const MAX_ATTEMPTS = 5;
/** Codes one address can be sent per window. */
const SEND_LIMIT = 5;
const SEND_WINDOW_MS = 15 * 60 * 1000;

/**
 * Codes sent in a day (UTC) across every address, so nobody can run up the
 * email bill or use the sign-in form to flood strangers. Addresses that have
 * never signed in have their own, smaller share: using that up doesn't lock
 * out the people already here.
 */
const DAILY_LIMIT = 500;
const DAILY_LIMIT_NEW = 100;
const DAY_MS = 24 * 60 * 60 * 1000;

const EMAIL_SHAPE = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;

/** Lowercase and trim; `null` when it isn't an address. */
function normalizeEmail(raw: string): string | null {
  const email = raw.trim().toLowerCase();
  return email.length <= 254 && EMAIL_SHAPE.test(email) ? email : null;
}

/** Six uniformly random digits, without modulo bias. */
function newCode(): string {
  const buffer = new Uint32Array(1);
  const ceiling = 4_294_000_000; // largest multiple of 10^6 below 2^32
  for (;;) {
    crypto.getRandomValues(buffer);
    if (buffer[0]! < ceiling) {
      return String(buffer[0]! % 1_000_000).padStart(6, "0");
    }
  }
}

async function hashCode(email: string, code: string): Promise<string> {
  const bytes = new TextEncoder().encode(`${email}:${code}`);
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, "0")).join("");
}

/**
 * Start a sign-in: replace any live code for the address with a new one and
 * return it, so the caller can email it. The code itself is never stored.
 */
export const start = mutation({
  args: { email: v.string() },
  returns: v.union(
    v.object({ ok: v.literal(true), email: v.string(), code: v.string() }),
    v.object({ ok: v.literal(false), error: v.literal("invalid_email") }),
    v.object({
      ok: v.literal(false),
      error: v.literal("rate_limited"),
      retryAfterMs: v.number(),
    }),
  ),
  handler: async (ctx, args) => {
    const email = normalizeEmail(args.email);
    if (email === null) {
      return { ok: false as const, error: "invalid_email" as const };
    }

    const now = Date.now();
    const windowStart = now - (now % SEND_WINDOW_MS);
    const counter = await ctx.db
      .query("sends")
      .withIndex("by_email_window", (q) =>
        q.eq("email", email).eq("windowStart", windowStart),
      )
      .unique();
    if (counter !== null && counter.count >= SEND_LIMIT) {
      return {
        ok: false as const,
        error: "rate_limited" as const,
        retryAfterMs: windowStart + SEND_WINDOW_MS - now,
      };
    }

    const owner = await ctx.db
      .query("owners")
      .withIndex("by_email", (q) => q.eq("email", email))
      .unique();
    const dayStart = now - (now % DAY_MS);
    const day = await ctx.db
      .query("dailySends")
      .withIndex("by_day", (q) => q.eq("dayStart", dayStart))
      .unique();
    const [total, toNew] = [day?.total ?? 0, day?.toNew ?? 0];
    if (total >= DAILY_LIMIT || (owner === null && toNew >= DAILY_LIMIT_NEW)) {
      return {
        ok: false as const,
        error: "rate_limited" as const,
        retryAfterMs: dayStart + DAY_MS - now,
      };
    }
    const today = { total: total + 1, toNew: toNew + (owner === null ? 1 : 0) };
    if (day === null) await ctx.db.insert("dailySends", { dayStart, ...today });
    else await ctx.db.patch(day._id, today);

    if (counter === null) {
      await ctx.db.insert("sends", { email, windowStart, count: 1 });
    } else {
      await ctx.db.patch(counter._id, { count: counter.count + 1 });
    }

    for (const old of await ctx.db
      .query("challenges")
      .withIndex("by_email", (q) => q.eq("email", email))
      .take(10)) {
      await ctx.db.delete(old._id);
    }

    const code = newCode();
    await ctx.db.insert("challenges", {
      email,
      codeHash: await hashCode(email, code),
      expiresAt: now + CODE_TTL_MS,
      attempts: 0,
    });
    return { ok: true as const, email, code };
  },
});

/**
 * Check a code. On success the challenge is consumed and the result names
 * the user that owns the address, or `null` for a new address. A wrong code
 * spends an attempt; the last attempt burns the challenge.
 */
export const verify = mutation({
  args: { email: v.string(), code: v.string() },
  returns: v.union(
    v.object({
      ok: v.literal(true),
      email: v.string(),
      ownerId: v.union(v.string(), v.null()),
    }),
    v.object({ ok: v.literal(false), error: v.literal("code_invalid") }),
  ),
  handler: async (ctx, args) => {
    const email = normalizeEmail(args.email);
    const code = args.code.replace(/\s+/g, "");
    if (email === null || !/^\d{6}$/.test(code)) {
      return { ok: false as const, error: "code_invalid" as const };
    }

    const challenge = await ctx.db
      .query("challenges")
      .withIndex("by_email", (q) => q.eq("email", email))
      .first();
    if (challenge === null) {
      return { ok: false as const, error: "code_invalid" as const };
    }
    if (challenge.expiresAt <= Date.now()) {
      await ctx.db.delete(challenge._id);
      return { ok: false as const, error: "code_invalid" as const };
    }

    if ((await hashCode(email, code)) !== challenge.codeHash) {
      if (challenge.attempts + 1 >= MAX_ATTEMPTS) {
        await ctx.db.delete(challenge._id);
      } else {
        await ctx.db.patch(challenge._id, { attempts: challenge.attempts + 1 });
      }
      return { ok: false as const, error: "code_invalid" as const };
    }

    await ctx.db.delete(challenge._id);
    const owner = await ctx.db
      .query("owners")
      .withIndex("by_email", (q) => q.eq("email", email))
      .unique();
    return { ok: true as const, email, ownerId: owner?.userId ?? null };
  },
});

/** Record that `userId` verified `email`. Called once, for a new user. */
export const recordOwner = mutation({
  args: { email: v.string(), userId: v.string() },
  returns: v.null(),
  handler: async (ctx, { email, userId }) => {
    const existing = await ctx.db
      .query("owners")
      .withIndex("by_email", (q) => q.eq("email", email))
      .unique();
    if (existing !== null) {
      throw new Error("This address already belongs to a user");
    }
    await ctx.db.insert("owners", { email, userId });
    return null;
  },
});

/** Delete expired challenges and old send counters, a batch at a time. */
export const cleanup = mutation({
  args: {},
  returns: v.null(),
  handler: async (ctx) => {
    const now = Date.now();
    for (const challenge of await ctx.db.query("challenges").take(500)) {
      if (challenge.expiresAt <= now) {
        await ctx.db.delete(challenge._id);
      }
    }
    for (const send of await ctx.db.query("sends").take(500)) {
      if (send.windowStart + SEND_WINDOW_MS <= now) {
        await ctx.db.delete(send._id);
      }
    }
    for (const day of await ctx.db.query("dailySends").take(500)) {
      if (day.dayStart + DAY_MS <= now) {
        await ctx.db.delete(day._id);
      }
    }
    return null;
  },
});

/** The account is gone: its address belongs to nobody now. */
export const forgetOwner = mutation({
  args: { userId: v.string() },
  returns: v.null(),
  handler: async (ctx, { userId }) => {
    for (const owner of await ctx.db
      .query("owners")
      .withIndex("by_user", (q) => q.eq("userId", userId))
      .take(10)) {
      await ctx.db.delete(owner._id);
    }
    return null;
  },
});

/** Delete every challenge, owner and counter. For convex/testing.ts only. */
export const reset = mutation({
  args: {},
  returns: v.null(),
  handler: async (ctx) => {
    for (const table of ["challenges", "owners", "sends", "dailySends"] as const) {
      for (const row of await ctx.db.query(table).take(4000)) {
        await ctx.db.delete(row._id);
      }
    }
    return null;
  },
});

/** Forget how often `email` asked for a code. For convex/testing.ts only. */
export const forgetSends = mutation({
  args: { email: v.string() },
  returns: v.null(),
  handler: async (ctx, { email }) => {
    for (const row of await ctx.db
      .query("sends")
      .withIndex("by_email_window", (q) => q.eq("email", email.trim().toLowerCase()))
      .take(100)) {
      await ctx.db.delete(row._id);
    }
    return null;
  },
});

/** The verified address of a user, or `null`. */
export const emailOf = query({
  args: { userId: v.string() },
  returns: v.union(v.string(), v.null()),
  handler: async (ctx, { userId }) => {
    const owner = await ctx.db
      .query("owners")
      .withIndex("by_user", (q) => q.eq("userId", userId))
      .first();
    return owner?.email ?? null;
  },
});
