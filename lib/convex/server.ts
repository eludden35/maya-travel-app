import "server-only";

import type { FunctionArgs, FunctionReference, FunctionReturnType } from "convex/server";
import { fetchMutation, fetchQuery } from "convex/nextjs";

import { DataAccessError } from "@/lib/errors";
import { convexAuthNextjsAccessToken, convexUrl } from "@/lib/convex/auth";

/**
 * Calls into Convex from Server Components, Server Actions and Route
 * Handlers, as the signed-in user (the access token from the auth cookie).
 * Every authorization decision happens in the Convex function; this layer
 * only carries the token.
 *
 * - `readQuery` throws `DataAccessError` on a transport or server failure,
 *   so an outage renders the error page instead of "nothing here" (see
 *   tasks/lessons.md, 2026-10-29).
 * - `runMutation` returns `null` on failure; callers map it to "unknown".
 *   Expected refusals come back as statuses, never as thrown errors.
 */

async function options() {
  return { url: convexUrl, token: (await convexAuthNextjsAccessToken()) ?? undefined };
}

export async function readQuery<Q extends FunctionReference<"query">>(
  fn: Q,
  args: FunctionArgs<Q>,
  operation: string,
): Promise<FunctionReturnType<Q>> {
  // Outside the try: reading cookies can throw Next.js's own control-flow
  // signals (dynamic rendering), which must reach Next.js untouched.
  const opts = await options();
  try {
    return await fetchQuery(fn, args, opts);
  } catch (error) {
    throw new DataAccessError(operation, {
      message: error instanceof Error ? error.message : String(error),
    });
  }
}

export async function runMutation<M extends FunctionReference<"mutation">>(
  fn: M,
  args: FunctionArgs<M>,
  operation: string,
): Promise<FunctionReturnType<M> | null> {
  const opts = await options();
  try {
    return await fetchMutation(fn, args, opts);
  } catch (error) {
    console.error(`${operation} failed`, error instanceof Error ? error.message : String(error));
    return null;
  }
}

/** A mutation that needs no session (sign-in), with errors left to the caller. */
export async function runPublicMutation<M extends FunctionReference<"mutation">>(
  fn: M,
  args: FunctionArgs<M>,
): Promise<FunctionReturnType<M>> {
  return await fetchMutation(fn, args, { url: convexUrl });
}
