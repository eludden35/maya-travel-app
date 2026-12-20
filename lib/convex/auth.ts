import "server-only";

import { setupConvexAuthServer, type CookieStore } from "@convex-dev/auth/ssr";
import { setupConvexAuthNextjs } from "@convex-dev/auth/ssr/nextjs";
import { cookies } from "next/headers";

import { api } from "@/convex/_generated/api";

/**
 * Convex Auth for Next.js (App Router, SSR). Sessions live in two httpOnly
 * cookies: a short-lived access token and a rotating refresh token. The
 * proxy (`proxy.ts`) refreshes the access token before every page request,
 * so Server Components and Server Actions always see a current one.
 */

export const convexUrl = process.env.NEXT_PUBLIC_CONVEX_URL!;

const secure = process.env.NODE_ENV === "production";

export const {
  convexAuthNextjsProxy,
  convexAuthNextjsAccessToken,
  isAuthenticatedNextjs,
} = setupConvexAuthNextjs({
  convexUrl,
  refreshSession: api.auth.refreshSession,
  isAuthenticated: api.auth.isAuthenticated,
  cookieOptions: { secure },
});

/**
 * The framework-agnostic auth route handlers, mounted at /auth/signin,
 * /auth/refresh and /auth/signout for Convex Auth's client provider. The
 * app's own forms sign in through Server Actions (app/auth/actions.ts).
 */
export const serverAuth = setupConvexAuthServer({
  convexUrl,
  refreshSession: api.auth.refreshSession,
  signOut: api.auth.signOut,
  signIn: [api.auth.signInWithEmailCode],
  cookieOptions: { secure },
});

export const authCookieOptions = { secure };

/**
 * `next/headers` cookies in the shape Convex Auth's cookie helpers take.
 * Server Actions and Route Handlers only (Server Components can't write).
 */
export async function nextCookieStore(): Promise<CookieStore> {
  const store = await cookies();
  return {
    get: (name) => store.get(name)?.value,
    set: (name, value, options) => {
      store.set(name, value, options);
    },
    delete: (name, options) => {
      store.delete({ name, ...options });
    },
  };
}
