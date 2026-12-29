import { vi } from "vitest";

/**
 * Signed-in callers in tests are `t.withIdentity({ subject: userId })`.
 * Convex Auth's `getAuthUserId` looks the session up in its component; here
 * it reads the user id straight from the identity, so the tests exercise
 * Jettison's authorization rather than Convex Auth's session store.
 */
vi.mock("@convex-dev/auth/server", async (importOriginal) => {
  const original = await importOriginal<Record<string, unknown>>();
  return {
    ...original,
    getAuthUserId: async (ctx: {
      auth: { getUserIdentity(): Promise<{ subject: string } | null> };
    }) => (await ctx.auth.getUserIdentity())?.subject ?? null,
  };
});
