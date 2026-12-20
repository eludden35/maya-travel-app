import { convexTest } from "convex-test";

import type { Id } from "./_generated/dataModel";
import emailCodeSchema from "./emailCode/schema";
import schema from "./schema";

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
