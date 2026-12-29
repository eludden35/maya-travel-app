import { convexAuthNextjsProxy } from "@/lib/convex/auth";

/**
 * Next.js 16's proxy (formerly middleware). Refreshes the Convex Auth
 * access token before each page request and Server Action, so Server
 * Components always see a current one (see lib/convex/auth.ts).
 */
export const proxy = convexAuthNextjsProxy();

export const config = {
  // Every request EXCEPT the /auth routes (they read and set the auth
  // cookies themselves), static assets, image optimization output, the generated icons /
  // manifest / robots.txt, and the Next.js internals.
  matcher: [
    "/((?!auth(?:/|$)|_next/static|_next/image|icon|apple-icon|manifest.webmanifest|robots.txt|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico)$).*)",
  ],
};
