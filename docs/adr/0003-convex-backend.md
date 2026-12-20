# 0003. Backend: Convex (replacing Supabase)

- Date: 2026-12-19
- Status: Accepted
- Supersedes: the backend part of [0001](0001-framework-choice.md) (Supabase Auth, Postgres, RLS, `@supabase/ssr`). Next.js, Tailwind, Vercel and pnpm stand.

## Context

Jettison ran on Supabase: Postgres with Row-Level Security, Supabase Auth (6-digit email codes), Storage for images, and a pgTAP suite proving the policies. Every write already went through a `security definer` RPC that checked the caller, validated, charged a rate limit and answered with a status, so most of the authorization logic lived in procedural SQL rather than in table policies.

The founder decided to move the backend to Convex (2026-12-19).

## Decision

- **Data and logic:** Convex. The schema is [`convex/schema.ts`](../../convex/schema.ts); every read and write is a Convex function in [`convex/`](../../convex/), one file per domain (`profiles`, `social`, `trips`, `money`, `invites`, `posts`, `images`, `admin`). Each SQL RPC became a function with the same checks, in the same order, returning the same status strings, so the Next.js data layer (`lib/*.ts`) kept its result unions.
- **Authorization:** in the functions, at the boundary. The caller's identity comes only from `currentUserId(ctx)` ([`convex/lib/auth.ts`](../../convex/lib/auth.ts)), never from an argument. Shared checks (`isTripMember`, `blockedEitherWay`, `inviteProblem`, `tripNets`, ...) live in [`convex/lib/trips.ts`](../../convex/lib/trips.ts) and mirror the old `private.*` SQL helpers by name. There is no client-side database access, so there is nothing for RLS to guard.
- **Auth:** Convex Auth v2 core (sessions, token signing) with a Jettison-owned sign-in method: a 6-digit code by email, in the local component [`convex/emailCode/`](../../convex/emailCode/) (SHA-256 of the code stored, 10-minute lifetime, 5 wrong guesses burn it, 5 sends per address per 15 minutes), sent through `@convex-dev/resend`. Convex Auth v2.1 has no typed-code method, only a magic link that works in the requesting browser, which brings back the laptop-then-phone failure Jettison left behind. The method binds to the core through `bindMethod`, which the package marks `@internal`; [`convex/auth.ts`](../../convex/auth.ts) narrows its type and fails the deploy if it disappears. **Check that file first on any `@convex-dev/auth` upgrade.**
- **Next.js integration:** `@convex-dev/auth/ssr` (httpOnly cookies, refresh in [`proxy.ts`](../../proxy.ts)). Server Components and Server Actions call Convex as the signed-in user through [`lib/convex/server.ts`](../../lib/convex/server.ts). Sign-in stays a pair of Server Actions that write the auth cookies.
- **Rate limits:** the same fixed-window rules, ported to [`convex/lib/rateLimit.ts`](../../convex/lib/rateLimit.ts), charged inside the mutation after validation.
- **Images:** Convex file storage. Next.js still strips EXIF with sharp before upload; `images.recordPending` checks type and size; nothing but the uploader and moderators can read an image until it's approved.
- **Admin:** allow-list and moderator changes are internal functions ([`convex/admin.ts`](../../convex/admin.ts)), callable only with the deployment's admin key (dashboard or `npx convex run`).
- **Tests:** the pgTAP suite became `convex-test` suites next to the functions (`convex/*.test.ts`), run by `pnpm test`: they call the public functions as anonymous and as several signed-in users and check every refusal path, including the money-privacy hard rule.

## Mapping notes

- People are `Id<"users">` (Convex Auth's users table) everywhere a `profile_id` was; a profile is a row keyed by `userId`.
- `created_at` is `_creationTime`; dates are `yyyy-mm-dd` strings; amounts stay integer minor units.
- Ids reach the data layer as strings and are normalized in each function (`normalizeId`): a malformed id is "not found", as a malformed uuid was. `lib/record-id.ts` replaces `lib/uuid.ts` for shape checks.
- Cascades the database did (deleting a trip, blocks removing follows) are explicit in the mutations. Invariants that were constraints (shares add up, one unrevoked invite per trip, settlements append-only) are enforced by the only functions that write those tables.
- Reports hide `decidedBy` and `decisionNote` from reporters by never returning reports to non-moderators at all.

## Consequences

- One language and one place for authorization; the checks are unit-testable without Docker.
- No database-level backstop: a new function that forgets a membership check leaks. Mitigations: every public function takes ids as strings and starts from `currentUserId`; the review checklist and `.cursor/rules/convex-security.mdc` require a convex-test case per refusal path; money reads are confined to `convex/money.ts`.
- The email-code method depends on an internal Convex Auth API (see above).
- UAT starts empty on Convex (test data only; nothing migrated). The Supabase project can be paused once UAT runs on Convex.
