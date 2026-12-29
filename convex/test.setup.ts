import { convexTest } from "convex-test";

import { api } from "./_generated/api";
import type { Id } from "./_generated/dataModel";
import emailCodeSchema from "./emailCode/schema";
import schema from "./schema";
// Convex Auth's own component, compiled: its test helper ships as TypeScript
// that this project's compiler settings don't take.
import authSchema from "../node_modules/@convex-dev/auth/dist/component/schema.js";

/**
 * convex-test harness. Signed-in callers are `t.withIdentity({ subject })`
 * where `subject` is the user id (see test.mocks.ts).
 */

const all = import.meta.glob("./**/*.{ts,js}");
/** Modules Convex deploys: one dot in the file name (Convex skips the rest). */
const deployable = (path: string) =>
  (path.split("/").pop()!.match(/\./g) ?? []).length === 1;

export const modules = Object.fromEntries(
  Object.entries(all).filter(([path]) => deployable(path) && !path.startsWith("./emailCode/")),
);
const emailCodeModules = Object.fromEntries(
  Object.entries(all)
    .filter(([path]) => deployable(path) && path.startsWith("./emailCode/"))
    .map(([path, load]) => [path.replace("./emailCode/", "./"), load]),
);

const authModules = import.meta.glob("../node_modules/@convex-dev/auth/dist/component/**/*.js");

declare global {
  interface ImportMeta {
    /** Vite's module glob (vitest transforms the call). */
    // eslint-disable-next-line @typescript-eslint/no-explicit-any -- convex-test's own type
    glob(pattern: string | string[]): Record<string, () => Promise<any>>;
  }
}

export function newTest() {
  const t = convexTest(schema, modules);
  t.registerComponent("emailCode", emailCodeSchema, emailCodeModules);
  t.registerComponent("auth", authSchema, authModules);
  return t;
}

export type Test = ReturnType<typeof newTest>;

/** A signed-in user with no profile yet. */
export async function newUser(t: Test, email: string): Promise<Id<"users">> {
  return await t.run(async (ctx) => ctx.db.insert("users", { email }));
}

/** A signed-in, onboarded user. */
export async function newMember(
  t: Test,
  handle: string,
  opts: { moderator?: boolean; discoverable?: boolean } = {},
): Promise<Id<"users">> {
  const userId = await newUser(t, `${handle}@example.com`);
  await t.run(async (ctx) => {
    await ctx.db.insert("profiles", {
      userId,
      handle,
      displayName: handle[0]!.toUpperCase() + handle.slice(1),
      isModerator: opts.moderator ?? false,
      isDiscoverable: opts.discoverable ?? true,
      updatedAt: Date.now(),
    });
  });
  return userId;
}

export function as(t: Test, userId: Id<"users">) {
  return t.withIdentity({ subject: userId });
}

export async function allowlist(t: Test, entry: string) {
  await t.run(async (ctx) => {
    await ctx.db.insert("onboardingAllowlist", { entry });
  });
}

export async function storeFile(t: Test, type = "image/jpeg"): Promise<Id<"_storage">> {
  return await t.run(async (ctx) =>
    ctx.storage.store(new Blob([new Uint8Array([1, 2, 3, 4])], { type })),
  );
}

/** A recorded, unused photo. */
export async function newUpload(
  t: Test,
  userId: Id<"users">,
  use: "avatar" | "cover" | "post",
): Promise<string> {
  const storageId = await storeFile(t);
  return (await as(t, userId).mutation(api.images.record, { storageId, use, width: 4, height: 3 }))!;
}

/** Put people straight on a trip, without an invite. */
export async function addMembers(t: Test, tripId: string, ...userIds: Id<"users">[]) {
  await t.run(async (ctx) => {
    for (const userId of userIds) {
      await ctx.db.insert("tripMembers", {
        tripId: tripId as Id<"trips">,
        userId,
        role: "member",
        joinedAt: Date.now(),
      });
    }
  });
}

/** A place as if a search had found it: its id, to save a trip with. */
export async function newPlace(t: Test, label = "Lisbon, Portugal", lat = 38.7, lng = -9.1): Promise<string> {
  return await t.run(async (ctx) =>
    ctx.db.insert("geoPlaces", { key: label, label, name: label.split(",")[0]!, kind: "city", lat, lng }),
  );
}
