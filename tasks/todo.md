# Real places for trips (ADR 0009)

**Decision:** founder, 2026-12-29. A trip's destination is picked from places that exist, and public trips need one.

- [x] Search on the server (Geoapify), saved places with our own ids, picker with a pin preview, trip page map, privacy page.
- [x] Founder: create a Geoapify account and set `GEOAPIFY_API_KEY` on Convex **before** merging, or nobody can pick a place.
- [x] With the key set: check that an island, a national park and a landmark can be found. Bali, Santorini and the Eiffel Tower couldn't, so each search now asks two Geoapify endpoints.

---

# Trip planning (ADR 0008)

**Decision:** founder, 2026-12-29. Plan the whole trip in the app, in five phases, one PR each. The plan is the "Jettison trip planning plan" doc.

- [x] Phase 1: group decisions and Stays. Options, three answers, suggested pick, lock, stepping out, cost split, planners, link previews, the lock-in moment.
- [x] Phase 2: "Your plan": the one next step, progress rings, and a reminder two days before a decide-by date.
- [x] Phase 3: Things to do. Idea board, swipe deck with buttons, in / maybe / skip, planners schedule ideas, starter ideas written by Claude when `ANTHROPIC_API_KEY` is set in Convex.
- [x] Phase 4: Flights. Suggested arrival window, each person's own flight (or "another way"), who lands when, a round map of where people fly from, Google Flights search links, remembered home airport.
- [x] Phase 5: Getting around. A decision per leg; options carry a mode, seats and a driver; the plan says when a ride doesn't seat everyone.

---

# MVP: the full v0 design

**Decision:** founder, 2026-12-29. The MVP is the whole v0 design (`v0/eludden35-73ab3f27`), built in phases, one PR each. The plan is the "Jettison MVP build plan" doc.

- [x] Phase 1: app shell, home, trips, trip page, add expense, pay, profile, moderation, in the v0 design.
- [x] Phase 2: photo posts, trip covers, avatars, feed, itinerary, trip visibility. Photos show at once and are reviewed when reported (founder decision).
- [x] Phase 3: reactions and comments.
- [x] Phase 4: notifications (in-app only) and direct messages (anyone not blocked).
- [x] Phase 5: Explore with a real interactive map, search, and asking to join a public trip.
- [x] Phase 6: account deletion, data export, a daily sign-in email cap, accessibility pass.
- [ ] Founder review, then merge PRs in order.

Departures from the v0 design:

- Trips keep their id in the address. A readable one would put private trip names in links and make unlisted trips guessable.
- "Pay my share" records a payment; it isn't a card checkout. Jettison doesn't move money.
- The Itinerary tab arrived in phase 2 (`tripMoments`), because the MVP is the whole design.

---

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
- [x] A global cap on sign-in emails (ADR 0007).
- [ ] Privacy page subprocessors changed (Convex, Resend): founder to review the copy and decide whether it needs a ToS version bump.
