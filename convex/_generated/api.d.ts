/* eslint-disable */
/**
 * Generated `api` utility.
 *
 * THIS CODE IS AUTOMATICALLY GENERATED.
 *
 * To regenerate, run `npx convex dev`.
 * @module
 */

import type {
  ApiFromModules,
  FilterApi,
  FunctionReference,
} from "convex/server";
import type * as account from "../account.js";
import type * as admin from "../admin.js";
import type * as auth from "../auth.js";
import type * as comments from "../comments.js";
import type * as crons from "../crons.js";
import type * as explore from "../explore.js";
import type * as joinRequests from "../joinRequests.js";
import type * as places from "../places.js";
import type * as plan from "../plan.js";
import type * as planIdeas from "../planIdeas.js";
import type * as flights from "../flights.js";
import type * as lib_plan from "../lib/plan.js";
import type * as images from "../images.js";
import type * as invites from "../invites.js";
import type * as lib_auth from "../lib/auth.js";
import type * as lib_follows from "../lib/follows.js";
import type * as lib_rateLimit from "../lib/rateLimit.js";
import type * as lib_text from "../lib/text.js";
import type * as lib_trips from "../lib/trips.js";
import type * as moments from "../moments.js";
import type * as reports from "../reports.js";
import type * as lib_media from "../lib/media.js";
import type * as lib_people from "../lib/people.js";
import type * as lib_posts from "../lib/posts.js";
import type * as lib_reports from "../lib/reports.js";
import type * as messages from "../messages.js";
import type * as notifications from "../notifications.js";
import type * as lib_notify from "../lib/notify.js";
import type * as money from "../money.js";
import type * as posts from "../posts.js";
import type * as profiles from "../profiles.js";
import type * as seed from "../seed.js";
import type * as social from "../social.js";
import type * as testing from "../testing.js";
import type * as tos from "../tos.js";
import type * as trips from "../trips.js";
import type * as users from "../users.js";

/**
 * A utility for referencing Convex functions in your app's API.
 *
 * Usage:
 * ```js
 * const myFunctionReference = api.myModule.myFunction;
 * ```
 */
declare const fullApi: ApiFromModules<{
  account: typeof account;
  admin: typeof admin;
  auth: typeof auth;
  comments: typeof comments;
  crons: typeof crons;
  explore: typeof explore;
  joinRequests: typeof joinRequests;
  places: typeof places;
  plan: typeof plan;
  planIdeas: typeof planIdeas;
  flights: typeof flights;
  "lib/plan": typeof lib_plan;
  images: typeof images;
  invites: typeof invites;
  "lib/auth": typeof lib_auth;
  "lib/follows": typeof lib_follows;
  "lib/rateLimit": typeof lib_rateLimit;
  "lib/text": typeof lib_text;
  "lib/trips": typeof lib_trips;
  moments: typeof moments;
  reports: typeof reports;
  "lib/media": typeof lib_media;
  "lib/people": typeof lib_people;
  "lib/posts": typeof lib_posts;
  "lib/reports": typeof lib_reports;
  messages: typeof messages;
  notifications: typeof notifications;
  "lib/notify": typeof lib_notify;
  money: typeof money;
  posts: typeof posts;
  profiles: typeof profiles;
  seed: typeof seed;
  social: typeof social;
  testing: typeof testing;
  tos: typeof tos;
  trips: typeof trips;
  users: typeof users;
}>;
export declare const api: FilterApi<
  typeof fullApi,
  FunctionReference<any, "public">
>;
export declare const internal: FilterApi<
  typeof fullApi,
  FunctionReference<any, "internal">
>;

export declare const components: {
  auth: import("@convex-dev/auth/_generated/component.js").ComponentApi<"auth">;
  emailCode: import("../emailCode/_generated/component.js").ComponentApi<"emailCode">;
  resend: import("@convex-dev/resend/_generated/component.js").ComponentApi<"resend">;
};
