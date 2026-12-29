/* eslint-disable */
/**
 * Generated `ComponentApi` utility.
 *
 * THIS CODE IS AUTOMATICALLY GENERATED.
 *
 * To regenerate, run `npx convex dev`.
 * @module
 */

import type { FunctionReference } from "convex/server";

export type ComponentApi<Name extends string | undefined = string | undefined> = {
  challenges: {
    cleanup: FunctionReference<"mutation", "internal", {}, null, Name>;
    emailOf: FunctionReference<"query", "internal", { userId: string }, string | null, Name>;
    recordOwner: FunctionReference<"mutation", "internal", { email: string; userId: string }, null, Name>;
    forgetSends: FunctionReference<"mutation", "internal", { email: string }, null, Name>;
    forgetOwner: FunctionReference<"mutation", "internal", { userId: string }, null, Name>;
    reset: FunctionReference<"mutation", "internal", {}, null, Name>;
    start: FunctionReference<
      "mutation",
      "internal",
      { email: string },
      | { ok: true; email: string; code: string }
      | { ok: false; error: "invalid_email" }
      | { ok: false; error: "rate_limited"; retryAfterMs: number },
      Name
    >;
    verify: FunctionReference<
      "mutation",
      "internal",
      { email: string; code: string },
      | { ok: true; email: string; ownerId: string | null }
      | { ok: false; error: "code_invalid" },
      Name
    >;
  };
};
