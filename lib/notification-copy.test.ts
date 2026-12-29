import { describe, expect, it } from "vitest";

import { notificationHref, whatLine, whoLine } from "@/lib/notification-copy";

const actor = { id: "a", handle: "alice", display_name: "Alice Moreno", avatar_url: null };

describe("alerts read as a sentence", () => {
  it("names one person and counts the rest", () => {
    expect(whoLine({ actor, others: 0 })).toBe("Alice Moreno");
    expect(whoLine({ actor, others: 1 })).toBe("Alice Moreno and 1 other");
    expect(whoLine({ actor, others: 4 })).toBe("Alice Moreno and 4 others");
    expect(whoLine({ actor: null, others: 0 })).toBe("Jettison");
  });

  it("counts expenses, not reactions", () => {
    expect(whatLine({ kind: "expense_added", count: 1 })).toBe("added an expense");
    expect(whatLine({ kind: "expense_added", count: 3 })).toBe("added 3 expenses");
    expect(whatLine({ kind: "reaction", count: 3 })).toBe("reacted to your post");
  });

  it("leads to the post, the right tab of the trip, or the person", () => {
    const trip = { id: "t", name: "Kyoto" };
    expect(notificationHref({ kind: "comment", category: "social", post: { id: "p", body: "" }, trip: null, actor })).toBe("/posts/p");
    expect(notificationHref({ kind: "trip_join", category: "trips", post: null, trip, actor })).toBe("/trips/t?tab=members");
    expect(notificationHref({ kind: "plan_locked", category: "trips", post: null, trip, actor })).toBe("/trips/t?tab=plan");
    expect(notificationHref({ kind: "expense_added", category: "money", post: null, trip, actor })).toBe("/trips/t?tab=money");
    expect(notificationHref({ kind: "follow", category: "social", post: null, trip: null, actor })).toBe("/profile/alice");
  });
});
