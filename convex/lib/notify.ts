import type { Doc, Id } from "../_generated/dataModel";
import type { MutationCtx } from "../_generated/server";
import { hiddenPeople } from "./people";

type Kind = Doc<"notifications">["kind"];

const CATEGORY: Record<Kind, Doc<"notifications">["category"]> = {
  follow: "social",
  reaction: "social",
  comment: "social",
  taken_down: "social",
  trip_join: "trips",
  join_request: "trips",
  join_accepted: "trips",
  expense_added: "money",
  payment_recorded: "money",
  payment_reminder: "money",
  plan_opened: "trips",
  plan_locked: "trips",
  plan_nudge: "trips",
};

/** Events on one subject by one person fold; so do many people on one post. */
const FOLDS_BY_ACTOR: ReadonlySet<Kind> = new Set(["expense_added", "payment_recorded", "payment_reminder"]);

/**
 * Tell someone about something, in the same transaction as the thing itself.
 * In-app only. Unread news about the same subject folds into one line, so ten
 * reactions on a post are one alert. Nothing about yourself; nothing social
 * from someone you blocked, muted or were blocked by. Trip and money news
 * comes through even then: you still share the trip and its bill.
 */
export async function notify(
  ctx: MutationCtx,
  event: {
    userId: Id<"users">;
    kind: Kind;
    /** Unset when Jettison's moderators did it. */
    actorId?: Id<"users">;
    postId?: Id<"tripPosts">;
    tripId?: Id<"trips">;
  },
) {
  const { userId, kind, actorId } = event;
  if (actorId === userId) return;
  const category = CATEGORY[kind];
  if (category === "social" && actorId && (await hiddenPeople(ctx, userId)).has(actorId)) return;

  const foldKey = [
    kind,
    event.postId ?? event.tripId ?? "",
    FOLDS_BY_ACTOR.has(kind) ? (actorId ?? "") : "",
  ].join("|");
  const now = Date.now();
  const unread = await ctx.db
    .query("notifications")
    .withIndex("by_user_fold", (q) => q.eq("userId", userId).eq("foldKey", foldKey))
    .order("desc")
    .first();
  if (unread !== null && !unread.read) {
    const actorIds = actorId
      ? [actorId, ...unread.actorIds.filter((id) => id !== actorId)].slice(0, 100)
      : unread.actorIds;
    await ctx.db.patch(unread._id, { actorIds, count: unread.count + 1, updatedAt: now });
    return;
  }
  await ctx.db.insert("notifications", {
    userId,
    kind,
    category,
    actorIds: actorId ? [actorId] : [],
    count: 1,
    postId: event.postId,
    tripId: event.tripId,
    foldKey,
    read: false,
    updatedAt: now,
  });
}
