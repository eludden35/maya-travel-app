import { serverAuth } from "@/lib/convex/auth";

/** Convex Auth's own route (see lib/convex/auth.ts). */
export const POST = serverAuth.convexProxyHandler;
