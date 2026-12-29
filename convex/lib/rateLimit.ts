import type { Id } from "../_generated/dataModel";
import type { MutationCtx } from "../_generated/server";

/**
 * Per-user write limits, fixed windows, ported unchanged from
 * `private.rate_limit_rules`. The thresholds live here, server-side, so a
 * caller can't pick its own.
 */
export const RATE_LIMIT_RULES = {
  handle_create: { max: 5, windowSeconds: 3600 },
  profile_update: { max: 30, windowSeconds: 3600 },
  follow: { max: 100, windowSeconds: 3600 },
  block: { max: 50, windowSeconds: 3600 },
  post: { max: 10, windowSeconds: 3600 },
  post_daily: { max: 30, windowSeconds: 86400 },
  report: { max: 10, windowSeconds: 3600 },
  reaction: { max: 300, windowSeconds: 3600 },
  comment: { max: 60, windowSeconds: 3600 },
  dm: { max: 100, windowSeconds: 3600 },
  join_request: { max: 20, windowSeconds: 86400 },
  images_upload: { max: 60, windowSeconds: 3600 },
  tos_accept: { max: 10, windowSeconds: 3600 },
  trip_create: { max: 10, windowSeconds: 3600 },
  trip_write: { max: 60, windowSeconds: 3600 },
  expense_write: { max: 120, windowSeconds: 3600 },
  trip_invite: { max: 30, windowSeconds: 3600 },
  trip_join: { max: 20, windowSeconds: 3600 },
  settlement_write: { max: 60, windowSeconds: 3600 },
  plan_write: { max: 240, windowSeconds: 3600 },
  plan_answer: { max: 900, windowSeconds: 3600 },
  link_preview: { max: 40, windowSeconds: 3600 },
  place_search: { max: 120, windowSeconds: 3600 },
  place_search_daily: { max: 300, windowSeconds: 86400 },
  plan_ideas: { max: 6, windowSeconds: 86400 },
} as const;

export type RateLimitSurface = keyof typeof RATE_LIMIT_RULES;

/**
 * Charge one write to `userId` on `surface`. Returns 0 when allowed,
 * otherwise the seconds until the window resets. Like the SQL original, a
 * refused attempt still counts, so hammering a limit doesn't reset it.
 * Call it after validation, right before the write, in the same mutation.
 */
export async function consumeRateLimit(
  ctx: MutationCtx,
  userId: Id<"users">,
  surface: RateLimitSurface,
): Promise<number> {
  const rule = RATE_LIMIT_RULES[surface];
  const windowMs = rule.windowSeconds * 1000;
  const now = Date.now();
  const windowStart = now - (now % windowMs);

  const counter = await ctx.db
    .query("rateLimitCounters")
    .withIndex("by_user_surface_window", (q) =>
      q.eq("userId", userId).eq("surface", surface).eq("windowStart", windowStart),
    )
    .unique();

  let count: number;
  if (counter === null) {
    count = 1;
    await ctx.db.insert("rateLimitCounters", { userId, surface, windowStart, count });
  } else {
    count = counter.count + 1;
    await ctx.db.patch(counter._id, { count });
  }

  if (count <= rule.max) {
    return 0;
  }
  return Math.max(1, Math.ceil((windowStart + windowMs - now) / 1000));
}
