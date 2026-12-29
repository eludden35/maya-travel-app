/** How an alert reads, and where it leads. Never an amount (ADR 0002). */

export type NotificationCategory = "social" | "trips" | "money";

export type Notification = {
  id: string;
  kind:
    | "follow"
    | "reaction"
    | "comment"
    | "taken_down"
    | "trip_join"
    | "join_request"
    | "join_accepted"
    | "expense_added"
    | "payment_recorded"
    | "payment_reminder"
    | "plan_opened"
    | "plan_locked"
    | "plan_nudge";
  category: NotificationCategory;
  actor: { id: string; handle: string; display_name: string; avatar_url: string | null } | null;
  others: number;
  count: number;
  post: { id: string; body: string } | null;
  trip: { id: string; name: string } | null;
  read: boolean;
  updated_at: string;
};

/** "Alice Moreno", "Alice Moreno and 1 other", "Alice Moreno and 4 others". */
export function whoLine(n: Pick<Notification, "actor" | "others">): string {
  if (n.actor === null) return "Jettison";
  if (n.others === 0) return n.actor.display_name;
  return `${n.actor.display_name} and ${n.others} ${n.others === 1 ? "other" : "others"}`;
}

export function whatLine(n: Pick<Notification, "kind" | "count">): string {
  switch (n.kind) {
    case "follow":
      return "followed you";
    case "reaction":
      return "reacted to your post";
    case "comment":
      return "commented on your post";
    case "taken_down":
      return "took down something you posted, after a report";
    case "trip_join":
      return "joined your trip";
    case "join_request":
      return "asked to join";
    case "join_accepted":
      return "said yes. You're on";
    case "expense_added":
      return n.count === 1 ? "added an expense" : `added ${n.count} expenses`;
    case "payment_recorded":
      return n.count === 1 ? "recorded a payment with you" : `recorded ${n.count} payments with you`;
    case "payment_reminder":
      return "asked you to settle up";
    case "plan_opened":
      return n.count === 1 ? "opened a decision for" : `opened ${n.count} decisions for`;
    case "plan_locked":
      return n.count === 1 ? "locked in a decision for" : `locked in ${n.count} decisions for`;
    case "plan_nudge":
      return "is waiting on your answer for";
  }
}

export function notificationHref(n: Pick<Notification, "category" | "kind" | "post" | "trip" | "actor">): string {
  if (n.post) return `/posts/${n.post.id}`;
  if (n.trip) return `/trips/${n.trip.id}?tab=${n.category === "money" ? "money" : n.kind.startsWith("plan_") ? "plan" : "members"}`;
  return n.actor ? `/profile/${n.actor.handle}` : "/notifications";
}
