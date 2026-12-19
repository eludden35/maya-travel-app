# Backend move: Supabase → Convex

**Decision:** founder, 2026-12-19. Recorded in [`docs/adr/0003-convex-backend.md`](../docs/adr/0003-convex-backend.md). No Bead yet: file one for the follow-ups below.

## Founder decisions (2026-12-19)

| # | Question | Answer |
|---|---|---|
| D1 | Sign-in on Convex? | Keep 6-digit email codes, as a custom method on Convex Auth (its v2.1 has only same-browser magic links). Emails through Resend. |
| D2 | UAT data? | Start fresh; port the seed only. |
| D3 | Scope? | Full cutover in one branch: remove Supabase, port every feature and the pgTAP suite. |

## Done

- [x] `convex/schema.ts` from the 18 migrations; every RPC as a Convex function with the same checks, order and status strings.
- [x] Email-code sign-in: local component `convex/emailCode` + `convex/auth.ts` on Convex Auth's core; Next.js Server Actions write the auth cookies; `proxy.ts` refreshes.
- [x] Rate limits, invites, posts and reports, money, images (Convex storage), admin internal functions, crons, seed, e2e hooks.
- [x] `lib/*.ts` data layer swapped to `lib/convex/server.ts`, result unions unchanged; `lib/uuid.ts` → `lib/record-id.ts`.
- [x] pgTAP → 89 `convex-test` cases (`convex/*.test.ts`), incl. money privacy on a public trip.
- [x] Supabase code, migrations, tests and packages removed; README, AGENTS.md, ADRs, rules, CI, env template, privacy page updated.

## Review

Proof: `pnpm typecheck`, `tsc -p convex/tsconfig.json`, `pnpm lint`, `pnpm check:secrets`, `pnpm test` (278 unit + 89 Convex), `next build` (with Google Fonts stubbed: the build sandbox couldn't reach them).

Not yet proven, because no Convex deployment was reachable from the build sandbox:

- `convex/_generated/` is hand-generated; the first `npx convex dev` replaces it. Commit what it writes.
- The deploy itself, the real sign-in round trip (Resend email, cookies, refresh) and the Playwright suite.

## Follow-ups

- [ ] First `npx convex dev`, commit regenerated `convex/_generated`, run `seed:run`, sign in end to end, then `pnpm test:e2e`.
- [ ] Create the CI dev deployment: `CONVEX_DEPLOY_KEY_CI` secret + `CONVEX_URL_CI` variable.
- [ ] UAT: Vercel build command `npx convex deploy --cmd 'pnpm build'`, `CONVEX_DEPLOY_KEY`, Resend domain + env vars, allow-list testers; pause the Supabase project.
- [ ] A global cap on sign-in emails (today: 5 per address per 15 minutes, nothing across addresses).
- [ ] Privacy page subprocessors changed (Convex, Resend): founder to review the copy and decide whether it needs a ToS version bump.
