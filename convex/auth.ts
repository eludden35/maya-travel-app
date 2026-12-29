import { setupConvexAuth } from "@convex-dev/auth/server";
import { Resend } from "@convex-dev/resend";
import type {
  FunctionReference,
  RegisteredMutation,
} from "convex/server";
import { v, type ObjectType, type PropertyValidators } from "convex/values";

import { components, internal } from "./_generated/api";
import { env, mutation, type MutationCtx } from "./_generated/server";

/**
 * Sign-in: a 6-digit code sent by email, typed into the browser that asked
 * for it. Works when the email is opened on another device (the reason
 * Jettison moved off links in the Supabase days).
 *
 * Convex Auth v2.1 ships no typed-code method, so this one is built on the
 * core's method binding (`bindMethod`), which the package marks @internal:
 * its runtime is stable but its types aren't published. The narrow type
 * below covers exactly what is used, and the guard fails the deploy if a
 * future version drops it. On a Convex Auth upgrade, check this file first.
 *
 * Flow:
 *   1. `sendSignInCode({ email })` — anyone. The emailCode component makes a
 *      code (hash stored, 10 minutes, 5 sends per address per 15 minutes)
 *      and this mutation queues the email through Resend.
 *   2. `signInWithEmailCode({ email, code })` — the component checks the
 *      code (5 wrong guesses burn it). The address's user signs in, or is
 *      created on first sign-in. Returns the session tokens; the Next.js
 *      server action puts them in httpOnly cookies.
 */

const auth = setupConvexAuth({ component: components.auth });
export const { signOut, refreshSession, isAuthenticated } = auth;

type EmailCodeProfile = { email: string };
type TokenBundle = {
  accessToken: string;
  refreshToken: string;
  refreshTokenExpiresAt: number;
  userId: string;
};
type MethodCtx = MutationCtx & {
  convexAuth: {
    completeSignIn(args: {
      userId: string;
      profile: EmailCodeProfile;
      authenticatedBy: object;
    }): Promise<TokenBundle>;
    signUpWithoutSession(args: {
      profile: EmailCodeProfile;
    }): Promise<{ userId: string }>;
  };
};
type BindMethod = (options: {
  name: "emailCode";
  createUser: FunctionReference<"mutation", "internal">;
}) => {
  authMutation: <Args extends PropertyValidators, Result>(fn: {
    args: Args;
    returns: unknown;
    handler: (ctx: MethodCtx, args: ObjectType<Args>) => Promise<Result>;
  }) => RegisteredMutation<"public", ObjectType<Args>, Promise<Result>>;
};

const bindMethod = (auth as unknown as { bindMethod?: BindMethod }).bindMethod;
if (typeof bindMethod !== "function") {
  throw new Error(
    "This version of @convex-dev/auth has no bindMethod; the email-code sign-in in convex/auth.ts needs updating.",
  );
}
const { authMutation }: ReturnType<BindMethod> = bindMethod.call(auth, {
  name: "emailCode",
  createUser: internal.users.createUser,
});

const tokenBundle = v.object({
  accessToken: v.string(),
  refreshToken: v.string(),
  refreshTokenExpiresAt: v.number(),
  userId: v.string(),
});

const resend = new Resend(components.resend, {
  // Trim: a pasted key often carries a trailing space or newline, which
  // Resend rejects as "API key is invalid".
  apiKey: env.RESEND_API_KEY?.trim(),
  testMode: env.RESEND_TEST_MODE !== "false",
});

function signInEmail(code: string) {
  const html = `<!doctype html><html><body style="font-family:system-ui,sans-serif;color:#1c1917">
<p>Your Jettison sign-in code:</p>
<p style="font-size:32px;font-weight:600;letter-spacing:6px;font-family:monospace">${code}</p>
<p>Type it on the page where you asked for it. It works for 10 minutes.</p>
<p style="color:#78716c">If you didn't ask to sign in, ignore this email.</p>
</body></html>`;
  const text = `Your Jettison sign-in code: ${code}\n\nType it on the page where you asked for it. It works for 10 minutes.\n\nIf you didn't ask to sign in, ignore this email.`;
  return { subject: `${code} is your Jettison sign-in code`, html, text };
}

export const sendSignInCode = mutation({
  args: { email: v.string() },
  returns: v.union(
    v.object({ ok: v.literal(true) }),
    v.object({ ok: v.literal(false), error: v.literal("invalid_email") }),
    v.object({ ok: v.literal(false), error: v.literal("rate_limited") }),
  ),
  handler: async (ctx, { email }) => {
    const started = await ctx.runMutation(components.emailCode.challenges.start, {
      email,
    });
    if (!started.ok) {
      return { ok: false as const, error: started.error };
    }

    if (!env.RESEND_API_KEY || !env.SENDER_EMAIL) {
      if (env.AUTH_LOG_CODES === "1") {
        // Local development and e2e only. Never set AUTH_LOG_CODES on a
        // hosted deployment: anyone with log access could sign in as anyone.
        console.log(`[AUTH_LOG_CODES] sign-in code for ${started.email}: ${started.code}`);
        return { ok: true as const };
      }
      throw new Error("Sign-in email is not configured: set RESEND_API_KEY and SENDER_EMAIL");
    }

    const message = signInEmail(started.code);
    await resend.sendEmail(ctx, {
      from: `${env.SENDER_NAME ?? "Jettison"} <${env.SENDER_EMAIL}>`,
      to: started.email,
      ...message,
    });
    return { ok: true as const };
  },
});

type SignInResult =
  | { status: "complete"; tokens: TokenBundle }
  | { status: "error"; userError: { error: "CODE_INVALID" } };

export const signInWithEmailCode: RegisteredMutation<
  "public",
  { email: string; code: string },
  Promise<SignInResult>
> = authMutation({
  args: { email: v.string(), code: v.string() },
  returns: v.union(
    v.object({ status: v.literal("complete"), tokens: tokenBundle }),
    v.object({
      status: v.literal("error"),
      userError: v.object({ error: v.literal("CODE_INVALID") }),
    }),
  ),
  handler: async (ctx: MethodCtx, { email, code }: { email: string; code: string }): Promise<SignInResult> => {
    const verified = await ctx.runMutation(components.emailCode.challenges.verify, {
      email,
      code,
    });
    if (!verified.ok) {
      return { status: "error" as const, userError: { error: "CODE_INVALID" as const } };
    }

    const profile = { email: verified.email };
    let userId = verified.ownerId;
    if (userId === null) {
      ({ userId } = await ctx.convexAuth.signUpWithoutSession({ profile }));
      await ctx.runMutation(components.emailCode.challenges.recordOwner, {
        email: verified.email,
        userId,
      });
    }
    const tokens = await ctx.convexAuth.completeSignIn({
      userId,
      profile,
      authenticatedBy: components.emailCode,
    });
    return { status: "complete" as const, tokens };
  },
});
