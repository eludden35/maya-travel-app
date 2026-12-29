import { defineSchema, defineTable } from "convex/server";
import { v } from "convex/values";

import { placeArea, placeKind } from "./lib/places";

/**
 * Jettison's data model, ported from the Supabase migrations (see
 * docs/adr/0003-convex-backend.md). Every read and write goes through a
 * function in this directory; there is no direct table access from clients,
 * so the authorization that RLS policies used to express lives in those
 * functions (helpers in convex/lib/).
 *
 * Conventions:
 * - A user is `Id<"users">`, created by Convex Auth on first sign-in. Every
 *   reference to a person ("profile_id", "member_id", ...) is that id.
 * - Amounts are integers in the trip currency's minor unit (cents), up to
 *   99,999,999,999, which is well inside the safe-integer range.
 * - Calendar dates are "yyyy-mm-dd" strings; instants are epoch milliseconds.
 * - `_creationTime` stands in for `created_at`.
 */

export const tripVisibility = v.union(
  v.literal("private"),
  v.literal("unlisted"),
  v.literal("public"),
);
/** A planner can lock the trip's plan decisions; the organizer names them. */
export const tripMemberRole = v.union(v.literal("organizer"), v.literal("planner"), v.literal("member"));
export const planKind = v.union(v.literal("stay"), v.literal("activity"), v.literal("transport"));
export const planLevel = v.union(v.literal("love"), v.literal("fine"), v.literal("no"));
export const transportMode = v.union(
  v.literal("transit"),
  v.literal("rental"),
  v.literal("driver"),
  v.literal("rideshare"),
  v.literal("walk"),
  v.literal("other"),
);
export const expenseSplit = v.union(v.literal("equal"), v.literal("exact"));
export const reportReason = v.union(
  v.literal("harassment"),
  v.literal("hate"),
  v.literal("private_info"),
  v.literal("sexual"),
  v.literal("spam"),
  v.literal("other"),
);
export const reportStatus = v.union(
  v.literal("open"),
  v.literal("resolved"),
  v.literal("dismissed"),
);
export const reportTarget = v.union(
  v.literal("trip_post"),
  v.literal("comment"),
  v.literal("message"),
  v.literal("profile"),
  v.literal("trip"),
);
/** Who sees a post beyond the trip's own members (ADR 0004). */
export const postAudience = v.union(
  v.literal("trip"),
  v.literal("followers"),
  v.literal("public"),
);
export const imageUse = v.union(v.literal("avatar"), v.literal("cover"), v.literal("post"));

export const notificationCategory = v.union(
  v.literal("social"),
  v.literal("trips"),
  v.literal("money"),
);
export const notificationKind = v.union(
  v.literal("follow"),
  v.literal("reaction"),
  v.literal("comment"),
  v.literal("taken_down"),
  v.literal("trip_join"),
  v.literal("join_request"),
  v.literal("join_accepted"),
  v.literal("expense_added"),
  v.literal("payment_recorded"),
  v.literal("payment_reminder"),
  v.literal("plan_opened"),
  v.literal("plan_locked"),
  v.literal("plan_nudge"),
);

export default defineSchema({
  /** One row per signed-in person. `email` is the verified sign-in address. */
  users: defineTable({
    email: v.optional(v.string()),
  }).index("by_email", ["email"]),

  /**
   * The public identity, created by `profiles.completeOnboarding`. Handles
   * are lowercase and never change. `isModerator` is set only by an
   * administrator (`admin.setModerator`, from the dashboard or CLI).
   */
  profiles: defineTable({
    userId: v.id("users"),
    handle: v.string(),
    displayName: v.string(),
    bio: v.optional(v.string()),
    isModerator: v.boolean(),
    isDiscoverable: v.boolean(),
    avatarImageId: v.optional(v.id("images")),
    /** The airport they usually fly from, remembered from their last flight. Members of their trips see it. */
    homeAirport: v.optional(v.string()),
    updatedAt: v.number(),
  })
    .index("by_user", ["userId"])
    .index("by_handle", ["handle"])
    .index("by_discoverable", ["isDiscoverable"])
    .searchIndex("search_name", { searchField: "displayName", filterFields: ["isDiscoverable"] }),

  follows: defineTable({
    followerId: v.id("users"),
    followeeId: v.id("users"),
  })
    .index("by_follower_followee", ["followerId", "followeeId"])
    .index("by_followee", ["followeeId"]),

  /** Only the blocker can read their blocks; the blocked party never learns. */
  blocks: defineTable({
    blockerId: v.id("users"),
    blockedId: v.id("users"),
  })
    .index("by_blocker_blocked", ["blockerId", "blockedId"])
    .index("by_blocked", ["blockedId"]),

  mutes: defineTable({
    muterId: v.id("users"),
    mutedId: v.id("users"),
  })
    .index("by_muter_muted", ["muterId", "mutedId"])
    .index("by_muted", ["mutedId"]),

  /** Fixed-window write counters. Rules live in convex/lib/rateLimit.ts. */
  rateLimitCounters: defineTable({
    userId: v.id("users"),
    surface: v.string(),
    windowStart: v.number(),
    count: v.number(),
  })
    .index("by_user_surface_window", ["userId", "surface", "windowStart"])
    .index("by_window", ["windowStart"]),

  tosAcceptances: defineTable({
    userId: v.id("users"),
    version: v.string(),
    ip: v.optional(v.string()),
    userAgent: v.optional(v.string()),
  }).index("by_user_version", ["userId", "version"]),

  /**
   * Invite-only gate. `entry` is "*", "@domain.tld" or "person@domain.tld",
   * lowercase. Managed with `admin.allowlistAdd` / `admin.allowlistRemove`.
   */
  onboardingAllowlist: defineTable({
    entry: v.string(),
    note: v.optional(v.string()),
  }).index("by_entry", ["entry"]),

  trips: defineTable({
    organizerId: v.id("users"),
    name: v.string(),
    description: v.optional(v.string()),
    startDate: v.optional(v.string()),
    endDate: v.optional(v.string()),
    visibility: tripVisibility,
    currency: v.string(),
    /** Where to: the label of the place they picked, or (older trips) what they typed. */
    destination: v.optional(v.string()),
    /** Up to three of `TRIP_VIBES` (convex/lib/text.ts). */
    vibes: v.optional(v.array(v.string())),
    /** The words on the trip's postage stamp; derived when unset. */
    stamp: v.optional(v.string()),
    coverImageId: v.optional(v.id("images")),
    /** The place they picked. Unset: not decided, or an older trip's typed destination. */
    place: v.optional(v.object({ id: v.id("geoPlaces"), kind: placeKind, area: v.optional(placeArea) })),
    /** Where that is. An older trip's is a best guess at what was typed. */
    lat: v.optional(v.number()),
    lng: v.optional(v.number()),
    updatedAt: v.number(),
  })
    .index("by_organizer", ["organizerId"])
    .index("by_visibility_end", ["visibility", "endDate"])
    .searchIndex("search_name", { searchField: "name", filterFields: ["visibility"] })
    .searchIndex("search_destination", {
      searchField: "destination",
      filterFields: ["visibility"],
    }),

  /** Real places a search has found (convex/places.ts). Written only by the server, never changed. */
  geoPlaces: defineTable({
    key: v.string(),
    label: v.string(),
    name: v.string(),
    country: v.optional(v.string()),
    kind: placeKind,
    lat: v.number(),
    lng: v.number(),
    area: v.optional(placeArea),
  }).index("by_key", ["key"]),

  /** Recent place searches and what they found, so the same letters aren't asked twice. Not who asked. */
  geoSearches: defineTable({
    query: v.string(),
    placeIds: v.array(v.id("geoPlaces")),
    expiresAt: v.number(),
  })
    .index("by_query", ["query"])
    .index("by_expiry", ["expiresAt"]),

  /** Someone asking to join a public trip. */
  joinRequests: defineTable({
    tripId: v.id("trips"),
    userId: v.id("users"),
    note: v.optional(v.string()),
    status: v.union(v.literal("open"), v.literal("accepted"), v.literal("declined")),
    decidedAt: v.optional(v.number()),
  })
    .index("by_trip_user", ["tripId", "userId"])
    .index("by_trip_status", ["tripId", "status"])
    .index("by_user", ["userId"]),

  tripMembers: defineTable({
    tripId: v.id("trips"),
    userId: v.id("users"),
    role: tripMemberRole,
    joinedAt: v.number(),
  })
    .index("by_trip_user", ["tripId", "userId"])
    .index("by_user", ["userId"]),

  /** Soft-deleted: `deletedAt` set means gone from every read. */
  expenses: defineTable({
    tripId: v.id("trips"),
    payerId: v.id("users"),
    description: v.string(),
    amount: v.number(),
    split: expenseSplit,
    createdBy: v.optional(v.id("users")),
    updatedBy: v.optional(v.id("users")),
    updatedAt: v.number(),
    deletedBy: v.optional(v.id("users")),
    deletedAt: v.optional(v.number()),
  }).index("by_trip", ["tripId"]),

  /** Each expense's shares always add up to its amount (checked on write). */
  expenseShares: defineTable({
    expenseId: v.id("expenses"),
    tripId: v.id("trips"),
    memberId: v.id("users"),
    amount: v.number(),
  })
    .index("by_expense", ["expenseId"])
    .index("by_trip", ["tripId"]),

  /** Append-only. A void is a new row that reverses another (`reversesId`). */
  settlements: defineTable({
    tripId: v.id("trips"),
    fromId: v.id("users"),
    toId: v.id("users"),
    amount: v.number(),
    reversesId: v.optional(v.id("settlements")),
    createdBy: v.id("users"),
  })
    .index("by_trip", ["tripId"])
    .index("by_reverses", ["reversesId"]),

  /** At most one unrevoked invite per trip. */
  tripInvites: defineTable({
    tripId: v.id("trips"),
    token: v.string(),
    createdBy: v.id("users"),
    expiresAt: v.number(),
    maxUses: v.number(),
    uses: v.number(),
    revokedAt: v.optional(v.number()),
  })
    .index("by_token", ["token"])
    .index("by_trip", ["tripId"]),

  /** The itinerary. `date` is "yyyy-mm-dd" and `time` "hh:mm", local to the trip. */
  tripMoments: defineTable({
    tripId: v.id("trips"),
    createdBy: v.id("users"),
    title: v.string(),
    date: v.optional(v.string()),
    time: v.optional(v.string()),
    place: v.optional(v.string()),
    note: v.optional(v.string()),
  }).index("by_trip", ["tripId"]),

  /**
   * Trip planning (ADR 0008): a decision is one question the group settles,
   * such as where to stay. Members only, like money.
   */
  planDecisions: defineTable({
    tripId: v.id("trips"),
    kind: planKind,
    title: v.string(),
    startDate: v.optional(v.string()),
    endDate: v.optional(v.string()),
    /** "yyyy-mm-dd": the day planners mean to lock it by. */
    decideBy: v.optional(v.string()),
    status: v.union(v.literal("open"), v.literal("decided")),
    chosenOptionId: v.optional(v.id("planOptions")),
    decidedBy: v.optional(v.id("users")),
    decidedAt: v.optional(v.number()),
    createdBy: v.optional(v.id("users")),
    /** The itinerary item locking it made, removed if it's reopened. */
    momentId: v.optional(v.id("tripMoments")),
    /** The expense its cost became. Reopening never touches it. */
    expenseId: v.optional(v.id("expenses")),
    nudgedAt: v.optional(v.number()),
  })
    .index("by_trip", ["tripId"])
    .index("by_status_decideBy", ["status", "decideBy"]),

  /**
   * How each person gets to a trip and home again (ADR 0008). One row per
   * person and direction. `own` means they're getting there another way.
   */
  flights: defineTable({
    tripId: v.id("trips"),
    userId: v.id("users"),
    direction: v.union(v.literal("arrive"), v.literal("depart")),
    own: v.boolean(),
    /** IATA codes, like "JFK". */
    from: v.optional(v.string()),
    to: v.optional(v.string()),
    /** The day and local time it lands (arriving) or leaves (departing). */
    date: v.optional(v.string()),
    time: v.optional(v.string()),
    flightNo: v.optional(v.string()),
    note: v.optional(v.string()),
  })
    .index("by_trip_user", ["tripId", "userId"])
    .index("by_user", ["userId"]),

  /** Where and when planners suggest everyone lands. A suggestion, not a rule. */
  flightTargets: defineTable({
    tripId: v.id("trips"),
    airport: v.string(),
    arriveDate: v.optional(v.string()),
    arriveFrom: v.optional(v.string()),
    arriveTo: v.optional(v.string()),
    departDate: v.optional(v.string()),
  }).index("by_trip", ["tripId"]),

  planOptions: defineTable({
    decisionId: v.id("planDecisions"),
    tripId: v.id("trips"),
    /** Unset once the person who added it deleted their account. */
    addedBy: v.optional(v.id("users")),
    title: v.string(),
    url: v.optional(v.string()),
    /** The picture read from `url`, kept in our own storage. */
    previewStorageId: v.optional(v.id("_storage")),
    /** Whole-group price in the trip's currency, minor units. */
    price: v.optional(v.number()),
    note: v.optional(v.string()),
    /** Starter ideas written by Claude are marked, and never added unasked. */
    suggested: v.optional(v.boolean()),
    mode: v.optional(transportMode),
    seats: v.optional(v.number()),
    driverId: v.optional(v.id("users")),
    date: v.optional(v.string()),
    time: v.optional(v.string()),
    place: v.optional(v.string()),
    /** An activity idea that's on the itinerary. */
    momentId: v.optional(v.id("tripMoments")),
  })
    .index("by_decision", ["decisionId"])
    .index("by_added", ["addedBy"]),

  /** One answer per person per option. */
  planAnswers: defineTable({
    decisionId: v.id("planDecisions"),
    optionId: v.id("planOptions"),
    userId: v.id("users"),
    level: planLevel,
  })
    .index("by_option_user", ["optionId", "userId"])
    .index("by_decision", ["decisionId"])
    .index("by_user", ["userId"]),

  /** A row means "doing my own thing" on that decision; none means going with the plan. */
  planOptOuts: defineTable({
    decisionId: v.id("planDecisions"),
    userId: v.id("users"),
    note: v.optional(v.string()),
  })
    .index("by_decision_user", ["decisionId", "userId"])
    .index("by_user", ["userId"]),

  /** What was read from a pasted link, until its option is saved. */
  linkPreviews: defineTable({
    userId: v.id("users"),
    url: v.string(),
    title: v.optional(v.string()),
    storageId: v.optional(v.id("_storage")),
  }).index("by_user", ["userId"]),

  /** Trip notes and photo postcards: a note is a post without photos. */
  tripPosts: defineTable({
    tripId: v.id("trips"),
    authorId: v.id("users"),
    body: v.string(),
    /** Unset on posts from before audiences: the trip's members. */
    audience: v.optional(postAudience),
    /** Up to ten, in order. None makes it a note. */
    photos: v.optional(v.array(v.object({ imageId: v.id("images"), alt: v.string() }))),
    momentId: v.optional(v.id("tripMoments")),
    takenDownAt: v.optional(v.number()),
    takenDownBy: v.optional(v.id("users")),
    /** Set while three or more reports on it are open. */
    hiddenAt: v.optional(v.number()),
    /** Kept in step with `reactions` and the visible `comments`. */
    reactions: v.optional(v.object({ join: v.number(), save: v.number(), wow: v.number() })),
    commentCount: v.optional(v.number()),
  })
    .index("by_trip", ["tripId"])
    .index("by_author", ["authorId"]),

  comments: defineTable({
    postId: v.id("tripPosts"),
    authorId: v.id("users"),
    body: v.string(),
    takenDownAt: v.optional(v.number()),
    takenDownBy: v.optional(v.id("users")),
    hiddenAt: v.optional(v.number()),
  })
    .index("by_post", ["postId"])
    .index("by_author", ["authorId"]),

  reactions: defineTable({
    postId: v.id("tripPosts"),
    userId: v.id("users"),
    kind: v.union(v.literal("join"), v.literal("save"), v.literal("wow")),
  })
    .index("by_post_user", ["postId", "userId", "kind"])
    .index("by_user_kind", ["userId", "kind"]),

  /** In-app alerts (convex/lib/notify.ts). Never holds an amount. */
  notifications: defineTable({
    userId: v.id("users"),
    kind: notificationKind,
    category: notificationCategory,
    /** Who did it, latest first. Empty when it was the moderators. */
    actorIds: v.array(v.id("users")),
    count: v.number(),
    postId: v.optional(v.id("tripPosts")),
    tripId: v.optional(v.id("trips")),
    /** Unread alerts with the same key are one line. */
    foldKey: v.string(),
    read: v.boolean(),
    updatedAt: v.number(),
  })
    .index("by_user", ["userId", "updatedAt"])
    .index("by_user_category", ["userId", "category", "updatedAt"])
    .index("by_user_read", ["userId", "read", "updatedAt"])
    .index("by_user_fold", ["userId", "foldKey", "updatedAt"])
    .index("by_updated", ["updatedAt"]),

  /** Direct messages (ADR 0005). `pair` is both user ids, sorted. */
  conversations: defineTable({ pair: v.string() }).index("by_pair", ["pair"]),

  /** One person's side of a conversation: two rows each. */
  conversationMembers: defineTable({
    conversationId: v.id("conversations"),
    userId: v.id("users"),
    otherId: v.id("users"),
    unread: v.number(),
    latestAt: v.number(),
  })
    .index("by_conversation_user", ["conversationId", "userId"])
    .index("by_user_latest", ["userId", "latestAt"])
    .index("by_user_unread", ["userId", "unread"]),

  messages: defineTable({
    conversationId: v.id("conversations"),
    senderId: v.id("users"),
    body: v.string(),
    /** What it's about: a trip both people are on. */
    tripId: v.optional(v.id("trips")),
    takenDownAt: v.optional(v.number()),
    takenDownBy: v.optional(v.id("users")),
  }).index("by_conversation", ["conversationId"]),

  /**
   * One report per reporter per target. `reportedText` keeps what was
   * reported even after the post is deleted. A reporter never sees
   * `decidedBy` or `decisionNote`.
   */
  reports: defineTable({
    reporterId: v.optional(v.id("users")),
    targetType: reportTarget,
    targetId: v.string(),
    tripId: v.optional(v.id("trips")),
    targetAuthorId: v.optional(v.id("users")),
    reportedText: v.string(),
    reason: reportReason,
    note: v.optional(v.string()),
    status: reportStatus,
    decidedBy: v.optional(v.id("users")),
    decidedAt: v.optional(v.number()),
    decisionNote: v.optional(v.string()),
  })
    .index("by_status", ["status"])
    .index("by_decided_at", ["decidedAt"])
    .index("by_reporter_target", ["reporterId", "targetType", "targetId"])
    .index("by_target_status", ["targetType", "targetId", "status"])
    .index("by_trip", ["tripId"])
    .index("by_author", ["targetAuthorId"]),

  /**
   * Photos (ADR 0004), stripped of EXIF before upload. `attached` once a
   * post, a trip or a profile uses it; the rest are swept after a day.
   */
  images: defineTable({
    /** Unset on a cover whose uploader deleted their account. */
    uploaderId: v.optional(v.id("users")),
    storageId: v.id("_storage"),
    use: imageUse,
    attached: v.boolean(),
    bytes: v.number(),
    width: v.optional(v.number()),
    height: v.optional(v.number()),
    mimeType: v.union(
      v.literal("image/jpeg"),
      v.literal("image/webp"),
      v.literal("image/png"),
    ),
  })
    .index("by_uploader", ["uploaderId"])
    .index("by_storage", ["storageId"])
    .index("by_attached", ["attached"]),
});
