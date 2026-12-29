import { v } from "convex/values";

import { components } from "./_generated/api";
import type { Id } from "./_generated/dataModel";
import { internalMutation, type MutationCtx } from "./_generated/server";
import { searchKey } from "./lib/places";

/**
 * Local development and end-to-end fixtures, ported from supabase/seed.sql:
 *
 *   npx convex run seed:run
 *
 * Refuses to run on a database that already has users. Alice organizes the
 * private Lisbon trip (Bob is in it, two notes), the public Joshua Tree trip
 * (Bob isn't in it) and the private Amalfi trip (Bob is in it, 26 notes, 36
 * costs, 8 payments). The founder is a moderator in no trip. Carol has
 * signed in but not onboarded. Everyone at @example.com may onboard.
 *
 * Rows are inserted oldest first, so creation order matches the story the
 * SQL seed told with backdated `created_at` values.
 */

async function person(
  ctx: MutationCtx,
  email: string,
  profile?: { handle: string; displayName: string; bio?: string; isModerator?: boolean },
): Promise<Id<"users">> {
  const userId = await ctx.db.insert("users", { email });
  // Signing in with this address finds this user instead of creating one.
  await ctx.runMutation(components.emailCode.challenges.recordOwner, { email, userId });
  if (profile) {
    await ctx.db.insert("profiles", {
      userId,
      handle: profile.handle,
      displayName: profile.displayName,
      bio: profile.bio,
      isModerator: profile.isModerator ?? false,
      isDiscoverable: true,
      updatedAt: Date.now(),
    });
  }
  return userId;
}

async function trip(
  ctx: MutationCtx,
  organizerId: Id<"users">,
  details: {
    name: string;
    description?: string;
    startDate: string;
    endDate: string;
    visibility: "private" | "public";
    destination: { name: string; country: string; lat: number; lng: number };
    vibes?: string[];
  },
  members: Id<"users">[],
): Promise<Id<"trips">> {
  const now = Date.now();
  const { destination, ...rest } = details;
  const { name, country, lat, lng } = destination;
  const label = `${name}, ${country}`;
  const placeId = await ctx.db.insert("geoPlaces", { key: `seed:${label}`, label, name, country, kind: "city", lat, lng });
  // So these can be searched for without a Geoapify key (local development and end-to-end tests).
  await ctx.db.insert("geoSearches", { query: searchKey(name.toLowerCase()), placeIds: [placeId], expiresAt: now + 30 * 86_400_000 });
  const tripId = await ctx.db.insert("trips", {
    organizerId,
    currency: "USD",
    updatedAt: now,
    ...rest,
    destination: label,
    place: { id: placeId, kind: "city" },
    lat,
    lng,
  });
  await ctx.db.insert("tripMembers", { tripId, userId: organizerId, role: "organizer", joinedAt: now });
  for (const userId of members) {
    await ctx.db.insert("tripMembers", { tripId, userId, role: "member", joinedAt: now });
  }
  return tripId;
}

const AMALFI_NOTES = [
  "The ferry to Positano leaves at 9:10; the 11:40 is always full.",
  "Who has the villa gate code? Asking for the airport shuttle.",
  "Dinner Saturday at Da Adolfo.\nThe boat picks us up at the pier at 7.",
  "Bring reef shoes. The beach below the villa is all pebbles.",
  "Lemon tasting in Minori: 10 places, Thursday morning.",
  "Path of the Gods walk: about 3 hours, start before the heat.",
  "Ravello concert tickets are 25 each; reply if you want one.",
  "Rental scooters need a licence photo uploaded by Friday.",
];
const AMALFI_COSTS = [
  "Ferry to Positano",
  "Villa groceries",
  "Dinner at Da Adolfo",
  "Boat to the beach",
  "Scooter rental",
  "Lemon tasting",
  "Airport shuttle",
  "Ravello concert",
  "Gelato round",
];

export const run = internalMutation({
  args: {},
  returns: v.string(),
  handler: async (ctx) => {
    if ((await ctx.db.query("users").first()) !== null) {
      return "skipped: the database already has users";
    }

    await ctx.db.insert("onboardingAllowlist", {
      entry: "@example.com",
      note: "local development and end-to-end tests",
    });

    const alice = await person(ctx, "alice@example.com", {
      handle: "alice",
      displayName: "Alice Moreno",
      bio: "Plans the trips. Books the van.",
    });
    const bob = await person(ctx, "bob@example.com", { handle: "bob", displayName: "Bob Okafor" });
    await person(ctx, "carol@example.com");
    await person(ctx, "founder@example.com", {
      handle: "founder",
      displayName: "Fran Founder",
      isModerator: true,
    });
    await ctx.db.insert("follows", { followerId: bob, followeeId: alice });

    const lisbon = await trip(
      ctx,
      alice,
      {
        name: "Lisbon long weekend",
        description: "Pastéis, trams and one very steep hill.",
        startDate: "2026-12-04",
        endDate: "2026-12-07",
        visibility: "private",
        destination: { name: "Lisbon", country: "Portugal", lat: 38.7078, lng: -9.1366 },
        vibes: ["City", "Food", "Slow"],
      },
      [bob],
    );
    await trip(
      ctx,
      alice,
      {
        name: "Joshua Tree climbing",
        startDate: "2027-03-12",
        endDate: "2027-03-15",
        visibility: "public",
        destination: { name: "Joshua Tree", country: "United States", lat: 34.1347, lng: -116.3131 },
        vibes: ["Desert", "Hike", "Stars"],
      },
      [],
    );
    await ctx.db.insert("tripPosts", {
      tripId: lisbon,
      authorId: alice,
      body: "Booked the flat in Alfama. Check-in is from 3pm,\nand the key is in the lockbox by the door.",
    });
    await ctx.db.insert("tripPosts", {
      tripId: lisbon,
      authorId: bob,
      body: "Landing at 11:40 on Friday. Anyone up for pastéis straight from the airport?",
    });

    const amalfi = await trip(
      ctx,
      alice,
      {
        name: "Amalfi coast reunion",
        description: "Ten of us, one villa, far too many lemons.",
        startDate: "2027-06-10",
        endDate: "2027-06-17",
        visibility: "private",
        destination: { name: "Amalfi", country: "Italy", lat: 40.634, lng: 14.6027 },
        vibes: ["Coast", "Food", "Family"],
      },
      [bob],
    );
    for (const moment of [
      { title: "Ferry to Positano", date: "2027-06-10", time: "09:10", place: "Salerno pier" },
      { title: "Villa check-in", date: "2027-06-10", time: "15:00", place: "Praiano" },
      { title: "Path of the Gods", date: "2027-06-12", time: "07:30", place: "Bomerano", note: "Three hours. Start before the heat." },
      { title: "Lemon tasting", date: "2027-06-13", place: "Minori" },
      { title: "Rent scooters" },
    ]) {
      await ctx.db.insert("tripMoments", { tripId: amalfi, createdBy: alice, ...moment });
    }
    for (let n = 26; n >= 1; n--) {
      await ctx.db.insert("tripPosts", {
        tripId: amalfi,
        authorId: n % 2 === 0 ? alice : bob,
        body: `Note ${n}: ${AMALFI_NOTES[(n - 1) % 8]}`,
      });
    }
    for (let n = 36; n >= 1; n--) {
      const payerId = n % 3 === 0 ? bob : alice;
      const otherId = payerId === alice ? bob : alice;
      const amount = 1200 + n * 437;
      const expenseId = await ctx.db.insert("expenses", {
        tripId: amalfi,
        payerId,
        description: `${AMALFI_COSTS[(n - 1) % 9]}, day ${1 + ((n - 1) % 7)}`,
        amount,
        split: "equal",
        createdBy: payerId,
        updatedAt: Date.now(),
      });
      await ctx.db.insert("expenseShares", {
        expenseId,
        tripId: amalfi,
        memberId: payerId,
        amount: amount - Math.floor(amount / 2),
      });
      await ctx.db.insert("expenseShares", {
        expenseId,
        tripId: amalfi,
        memberId: otherId,
        amount: Math.floor(amount / 2),
      });
    }
    for (let n = 8; n >= 1; n--) {
      await ctx.db.insert("settlements", {
        tripId: amalfi,
        fromId: bob,
        toId: alice,
        amount: 2000 + n * 150,
        createdBy: bob,
      });
    }
    return "ok";
  },
});
