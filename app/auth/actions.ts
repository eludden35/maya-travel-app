"use server";

import { writeAuthCookies } from "@convex-dev/auth/ssr";
import { redirect } from "next/navigation";

import { api } from "@/convex/_generated/api";
import {
  forgetSignIn,
  readNextPath,
  readSignInEmail,
  rememberSignIn,
} from "@/lib/auth-flow";
import { authCookieOptions, nextCookieStore } from "@/lib/convex/auth";
import { runPublicMutation } from "@/lib/convex/server";

/**
 * Email sign-in in two steps (convex/auth.ts):
 *
 *   1. `requestSignInCode` — emails a 6-digit code (10 minutes, 5 sends per
 *      address per 15 minutes).
 *   2. `verifySignInCode` — the user types the code; on success the session
 *      tokens go into httpOnly cookies. Five wrong guesses burn the code.
 *
 * A typed code works whichever device the email is read on, which a
 * same-browser magic link doesn't.
 *
 * Threat model (mini):
 * - Who can call this? Anyone (anon). The sends and the guesses are limited
 *   per address in the emailCode component.
 * - Verifying a code for a new address creates the user. While Jettison is
 *   invite-only, onboarding refuses addresses not on the allow-list, so a
 *   stray account sees nothing.
 * - PII: the address is never logged and never put in a URL.
 */
export async function requestSignInCode(formData: FormData) {
  const resend = formData.get("resend") === "1";
  const emailRaw = resend ? await readSignInEmail() : formData.get("email");
  const email = typeof emailRaw === "string" ? emailRaw.trim().toLowerCase() : "";
  if (email.length === 0) {
    redirect(`/auth/sign-in?error=${resend ? "code_expired" : "missing_email"}`);
  }

  let outcome: "ok" | "invalid_email" | "rate_limited" | "send_failed";
  try {
    const result = await runPublicMutation(api.auth.sendSignInCode, { email });
    outcome = result.ok ? "ok" : result.error;
  } catch (error) {
    console.error("requestSignInCode failed", error instanceof Error ? error.message : String(error));
    outcome = "send_failed";
  }
  if (outcome === "invalid_email") {
    redirect("/auth/sign-in?error=missing_email");
  }
  if (outcome !== "ok") {
    redirect(`/auth/sign-in?error=${outcome}`);
  }

  const next = resend ? await readNextPath() : formData.get("next");
  await rememberSignIn(email, typeof next === "string" ? next : null);
  redirect("/auth/sign-in?step=code");
}

export async function verifySignInCode(formData: FormData) {
  const email = await readSignInEmail();
  if (!email) {
    redirect("/auth/sign-in?error=code_expired");
  }

  const codeRaw = formData.get("code");
  const code = typeof codeRaw === "string" ? codeRaw.replace(/\s+/g, "") : "";
  if (!/^\d{6}$/.test(code)) {
    redirect("/auth/sign-in?step=code&error=code_invalid");
  }

  let tokens = null;
  try {
    const result = await runPublicMutation(api.auth.signInWithEmailCode, { email, code });
    tokens = result.status === "complete" ? result.tokens : null;
  } catch (error) {
    console.error("verifySignInCode failed", error instanceof Error ? error.message : String(error));
  }
  if (tokens === null) {
    redirect("/auth/sign-in?step=code&error=code_invalid");
  }

  await writeAuthCookies(await nextCookieStore(), tokens, authCookieOptions);
  const next = await readNextPath();
  await forgetSignIn();
  redirect(next);
}
