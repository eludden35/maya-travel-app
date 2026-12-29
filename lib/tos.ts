import "server-only";

import { api } from "@/convex/_generated/api";
import { readQuery, runMutation } from "@/lib/convex/server";
import { CURRENT_TOS_VERSION, type TosVersion } from "@/lib/legal";

/**
 * Server-only ToS data-layer helpers (Bead tripplanner-s3a.24).
 *
 * Pure data layer — no `revalidatePath`, no UI side-effects. First
 * acceptance happens inside the `complete_onboarding` RPC together with the
 * profile insert (`lib/profiles.ts#completeOnboarding`). `acceptCurrentTos`
 * here is for the re-acceptance interstitial after a version bump (the
 * deferred `tripplanner-s3a.27` flow). Both paths go through Convex
 * mutations (convex/profiles.ts, convex/tos.ts), which stamp the time
 * themselves.
 *
 * Constants/types vs helpers split: `CURRENT_TOS_VERSION` and `TosVersion`
 * live in `lib/legal.ts` because they have a different change rate (a
 * one-line bump per ToS revision) and a different review surface (legal
 * copy review) than this file's data-access code.
 *
 * IP / UA masking lives here — not in the SQL CHECK constraints — so the
 * masking is testable, reviewable in PRs, and applied consistently before
 * any column ever sees the raw value. The DB only stores the masked /
 * truncated form. See migration header for the threat-model framing.
 */

// ----------------------------------------------------------------------------
// Public types
// ----------------------------------------------------------------------------

/**
 * Result of recording an acceptance for the current ToS version.
 *
 * `alreadyAccepted: true` is the idempotent no-op case: a row for
 * (profile_id, CURRENT_TOS_VERSION) already exists and was not touched by
 * this call. The caller can treat both `alreadyAccepted` values as
 * success.
 */
export type AcceptResult =
  | { ok: true; alreadyAccepted: boolean }
  | { ok: false; error: "rate_limited" | "unauthorized" | "unknown" };

// ----------------------------------------------------------------------------
// IP / UA masking
//
// Implemented as exported pure functions so call-site tests can pin them
// without touching the DB.
// ----------------------------------------------------------------------------

/**
 * Mask an IPv4 dotted-quad to its /24 prefix: keep the first three octets,
 * set the fourth to 0. Returns null if the input is not a parseable IPv4
 * address.
 *
 *   maskIpv4("192.168.1.42") === "192.168.1.0"
 *   maskIpv4("not an ip")    === null
 */
export function maskIpv4(input: string): string | null {
  const parts = input.split(".");
  if (parts.length !== 4) return null;
  for (const part of parts) {
    if (!/^\d{1,3}$/.test(part)) return null;
    const n = Number(part);
    if (!Number.isInteger(n) || n < 0 || n > 255) return null;
  }
  return `${parts[0]}.${parts[1]}.${parts[2]}.0`;
}

/**
 * Mask an IPv6 address to its /48 prefix: keep the first three hextets,
 * drop the rest, append `::`. Returns null if the input is not a
 * confidently-parseable IPv6 address (we err on the side of storing null
 * rather than risk leaking more than intended).
 *
 *   maskIpv6("2001:db8:abcd:1234::1") === "2001:db8:abcd::"
 *   maskIpv6("::1")                   === "0:0:0::"
 *   maskIpv6("not an ip")             === null
 *
 * Implementation note: `::` shorthand needs careful expansion to a fixed
 * 8-hextet form before slicing. Naive split-on-`:` would mis-count
 * positions and the masked output would no longer represent the input's
 * actual /48 prefix. IPv4-mapped IPv6 (e.g. `::ffff:1.2.3.4`) is treated
 * as un-parseable and returns null — the helper does not try to be
 * clever about mixed forms.
 */
export function maskIpv6(input: string): string | null {
  if (input.includes(".")) return null;

  const doubleColonCount = (input.match(/::/g) ?? []).length;
  if (doubleColonCount > 1) return null;

  let parts: string[];
  if (doubleColonCount === 1) {
    const [head = "", tail = ""] = input.split("::");
    const headParts = head === "" ? [] : head.split(":");
    const tailParts = tail === "" ? [] : tail.split(":");
    const missing = 8 - headParts.length - tailParts.length;
    if (missing < 0) return null;
    parts = [
      ...headParts,
      ...Array<string>(missing).fill("0"),
      ...tailParts,
    ];
  } else {
    parts = input.split(":");
  }

  if (parts.length !== 8) return null;
  for (const part of parts) {
    if (!/^[0-9a-fA-F]{1,4}$/.test(part)) return null;
  }

  const prefix = parts.slice(0, 3).map((p) => p.toLowerCase()).join(":");
  return `${prefix}::`;
}

/**
 * Mask any client IP to its privacy-preserving prefix. Detects IPv4 vs
 * IPv6 by the presence of a colon. Returns null for missing/empty input
 * or anything we can't confidently parse.
 *
 * The caller (the Server Action) is responsible for plucking the first
 * IP out of `x-forwarded-for` before passing it in; this helper does not
 * try to interpret comma-separated header values.
 */
export function maskIp(input: string | null | undefined): string | null {
  if (!input) return null;
  const trimmed = input.trim();
  if (trimmed.length === 0) return null;
  if (trimmed.includes(":")) {
    return maskIpv6(trimmed);
  }
  return maskIpv4(trimmed);
}

/**
 * Truncate a user-agent string to <= 256 chars. Returns null for missing
 * or empty input. The DB CHECK constraint enforces the same length cap as
 * a belt-and-braces.
 */
export function truncateUserAgent(
  input: string | null | undefined,
): string | null {
  if (!input) return null;
  const trimmed = input.slice(0, 256);
  return trimmed.length > 0 ? trimmed : null;
}

// ----------------------------------------------------------------------------
// Public API
// ----------------------------------------------------------------------------

/**
 * Re-export of the constant for call sites that prefer a function shape
 * (e.g. parameterized helpers that take a "version provider").
 */
export function getCurrentTosVersion(): TosVersion {
  return CURRENT_TOS_VERSION;
}

/**
 * True when the signed-in user has accepted the current ToS version; false
 * when signed out, the conservative answer for a gate helper. For the
 * deferred `tripplanner-s3a.27` re-acceptance interstitial.
 */
export async function hasAcceptedCurrentTos(): Promise<boolean> {
  try {
    return await readQuery(
      api.tos.hasAccepted,
      { version: CURRENT_TOS_VERSION },
      "hasAcceptedCurrentTos",
    );
  } catch (error) {
    console.error(error);
    return false;
  }
}

/**
 * Record (or no-op) an acceptance for the signed-in user against
 * `CURRENT_TOS_VERSION`. Idempotent on (user, version); a repeat call
 * returns `alreadyAccepted: true`. Charges the `tos_accept` rate limit.
 *
 * `opts.ip` and `opts.userAgent` are masked / truncated INSIDE this
 * helper (see `maskIp` and `truncateUserAgent` above). The caller passes
 * the raw values from the request headers; the raw form never reaches the
 * database.
 */
export async function acceptCurrentTos(opts?: {
  ip?: string | null;
  userAgent?: string | null;
}): Promise<AcceptResult> {
  const status = await runMutation(
    api.tos.accept,
    {
      version: CURRENT_TOS_VERSION,
      ip: maskIp(opts?.ip),
      userAgent: truncateUserAgent(opts?.userAgent),
    },
    "acceptCurrentTos",
  );
  switch (status) {
    case "ok":
      return { ok: true, alreadyAccepted: false };
    case "already_accepted":
      return { ok: true, alreadyAccepted: true };
    case "rate_limited":
    case "unauthorized":
      return { ok: false, error: status };
    default:
      if (status !== null) {
        console.error("acceptCurrentTos returned an unexpected status", status);
      }
      return { ok: false, error: "unknown" };
  }
}
