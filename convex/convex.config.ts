import { defineApp } from "convex/server";
import { v } from "convex/values";
import auth from "@convex-dev/auth/convex.config.js";
import resend from "@convex-dev/resend/convex.config.js";

import emailCode from "./emailCode/convex.config";

/**
 * Components:
 * - `auth`: Convex Auth core (sessions, token minting).
 * - `emailCode`: Jettison's own sign-in method, a 6-digit code sent by email.
 *   Convex Auth v2 has no typed-code method (only a same-browser magic link),
 *   and Jettison needs codes that work when the email is read on another
 *   device. See convex/auth.ts.
 * - `resend`: delivers the sign-in emails.
 */
const app = defineApp({
  env: {
    // Resend: required in production. Without it, sign-in codes are only
    // written to the deployment logs when AUTH_LOG_CODES=1 (local dev, e2e).
    RESEND_API_KEY: v.optional(v.string()),
    SENDER_EMAIL: v.optional(v.string()),
    SENDER_NAME: v.optional(v.string()),
    AUTH_LOG_CODES: v.optional(v.string()),
    // Resend's own sandbox: only delivers to addresses Resend approves.
    // Set RESEND_TEST_MODE=false once the sending domain is verified.
    RESEND_TEST_MODE: v.optional(v.string()),
    // Extra onboarding allowlist entries, comma separated: full addresses
    // ("pat@example.com") or whole domains ("@example.com"). Read alongside
    // the onboardingAllowlist table, so access can change from the dashboard.
    ONBOARDING_ALLOWLIST: v.optional(v.string()),
    // Place search on the trip form (convex/places.ts). Without it, a trip
    // can only be saved as "not decided yet", so none can be public.
    GEOAPIFY_API_KEY: v.optional(v.string()),
    // A stand-in for Geoapify, for local and end-to-end testing.
    GEOAPIFY_URL: v.optional(v.string()),
    // Enables convex/testing.ts (e2e hooks). Local and CI deployments only.
    E2E_TESTING: v.optional(v.string()),
  },
});

app.use(auth);
app.use(emailCode);
app.use(resend);

export default app;
