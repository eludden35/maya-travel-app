import { AUTH_REFRESH_COOKIE, clearAuthCookies } from "@convex-dev/auth/ssr";
import { NextResponse, type NextRequest } from "next/server";

import { api } from "@/convex/_generated/api";
import { forgetInvite } from "@/lib/auth-flow";
import { authCookieOptions, nextCookieStore } from "@/lib/convex/auth";
import { runPublicMutation } from "@/lib/convex/server";

/**
 * Sign out. POST-only to satisfy the "destructive verbs use POST" baseline —
 * a GET would let any link or prefetch sign the user out unexpectedly.
 * Ends the session in Convex (best effort), clears the auth cookies, and
 * forgets an invite being followed, so the next person on this browser
 * doesn't inherit it.
 */
export async function POST(request: NextRequest) {
  const store = await nextCookieStore();
  const refreshToken = await store.get(AUTH_REFRESH_COOKIE);
  if (refreshToken) {
    try {
      await runPublicMutation(api.auth.signOut, { refreshToken });
    } catch {
      // Already signed out or expired: clearing the cookies is enough.
    }
  }
  await clearAuthCookies(store, authCookieOptions);
  await forgetInvite();
  return NextResponse.redirect(new URL("/", request.url), { status: 303 });
}
