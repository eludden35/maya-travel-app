# Jettison

> Jettison is the social network for group travel — discover trips worth joining with the people you actually know, plan them together, and split the money so no one fronts the bill.

Mobile-first web app. Public product name **Jettison**; the repo folder name (`maya-travel-app`) and the Beads issue prefix (`tripplanner`) are **legacy/internal** and scheduled to be renamed.

## Stack

Framework in [`docs/adr/0001-framework-choice.md`](docs/adr/0001-framework-choice.md); backend in [`docs/adr/0003-convex-backend.md`](docs/adr/0003-convex-backend.md); product direction in [`docs/adr/0002-social-vision-pivot.md`](docs/adr/0002-social-vision-pivot.md).

- **Next.js 16 App Router** + strict **TypeScript**
- **Convex**: database, server functions, file storage and crons, in [`convex/`](convex/). Every read and write goes through a function there, and authorization lives in those functions (helpers in [`convex/lib/`](convex/lib/)).
- **Convex Auth** with Jettison's own email-code sign-in ([`convex/auth.ts`](convex/auth.ts), [`convex/emailCode/`](convex/emailCode/)); codes are emailed through **Resend**. Sessions are httpOnly cookies refreshed in [`proxy.ts`](proxy.ts) (the Next.js 16 successor to `middleware.ts`).
- **Tailwind CSS v4**, with design tokens in the [`app/globals.css`](app/globals.css) `@theme` block
- **Vercel** for hosting (preview URLs per branch); **Sentry** for errors
- **Node 24** + **pnpm 11**

## First time

You need Node 24 (`nvm use` reads [`.nvmrc`](.nvmrc)), pnpm 11 (pinned in `package.json`; `corepack enable` picks it up) and a Convex account.

```bash
nvm use
pnpm install
npx convex dev                       # log in, create/link the project, push convex/, keep watching
```

In a second terminal, once `convex dev` is running:

```bash
npx convex env set AUTH_LOG_CODES 1  # local only: sign-in codes print in the convex dev output
npx convex run seed:run              # demo users and trips
pnpm dev
```

`npx convex dev` writes the deployment's URL to `.env.local`; set `NEXT_PUBLIC_CONVEX_URL` to it (see [`.env.local.example`](.env.local.example)). The app runs at [http://localhost:3000](http://localhost:3000).

- **Sign in** with any `@example.com` address: the seed allow-lists that domain, and the 6-digit code appears in the `npx convex dev` output.
- **Seed data:**
  - `alice@example.com` and `bob@example.com` already have profiles; `founder@example.com` is a moderator.
  - `carol@example.com` goes through onboarding.
  - Three demo trips: Lisbon, Joshua Tree (public) and Amalfi (notes, costs and payments).

To send real emails instead, verify a domain in Resend and set `RESEND_API_KEY`, `SENDER_EMAIL` (and `RESEND_TEST_MODE=false`) on the deployment with `npx convex env set`.

Starter ideas on the Plan tab are written by Claude. They're off until you set `ANTHROPIC_API_KEY` on the deployment (`npx convex env set ANTHROPIC_API_KEY ...`); without it the "Suggest ideas" button isn't shown.

Place search on the trip form comes from [Geoapify](https://www.geoapify.com/) (ADR 0009). Set `GEOAPIFY_API_KEY` on the deployment (`npx convex env set GEOAPIFY_API_KEY ...`). Without it only the seeded places can be found, by typing "lisbon", "joshua tree" or "amalfi", and other trips are saved as not decided yet.

## Scripts

| Script | What it does |
|---|---|
| `pnpm dev` | Next.js dev server (Turbopack). |
| `pnpm dev:convex` | `convex dev`: pushes `convex/` on every save and regenerates `convex/_generated`. |
| `pnpm build` / `pnpm start` | Production build, and serving it locally. |
| `pnpm lint` | ESLint (`eslint-config-next`). |
| `pnpm typecheck` | `tsc --noEmit` (app). `pnpm exec tsc -p convex/tsconfig.json` checks the backend. |
| `pnpm test` | Vitest: unit tests (`lib/**/*.test.ts`) and the Convex function tests (`convex/**/*.test.ts`, in-memory via `convex-test`). |
| `pnpm test:convex` | Only the Convex function tests: authorization, validation, rate limits, money privacy. |
| `pnpm test:e2e` | Playwright mobile smoke test against the linked deployment (seeded, with `E2E_TESTING=1` set on it). |
| `pnpm check:secrets` | Fails if a `"use client"` module can reach a server secret or the server-only Convex helpers. |

CI ([`.github/workflows/ci.yml`](.github/workflows/ci.yml)) runs the checks and the unit + Convex tests on every pull request, and the end-to-end tests once a CI deployment is configured.

## Environments

| | Convex | App |
|---|---|---|
| Local | Your dev deployment (`npx convex dev`) | `pnpm dev` |
| UAT | Project `jettison`, production deployment: test data only, invite-only | Vercel, `noindex` |
| Production | A new project at launch | Vercel |

Vercel deploys the backend with the frontend. The Convex project `jettison` is connected through Vercel's Convex integration (Vercel → Storage), which sets `CONVEX_DEPLOY_KEY` for Production and Preview. [`vercel.json`](vercel.json) makes every build run `npx convex deploy --cmd 'pnpm build'`, which pushes `convex/` and hands the deployment URL to the Next.js build as `NEXT_PUBLIC_CONVEX_URL`. Each preview gets its own empty Convex deployment, seeded with `seed:run`. Administrator tasks are internal functions, run from the Convex dashboard or the CLI:

```bash
npx convex run admin:allowlistAdd '{"entry":"tester@example.org"}'   # or "@domain.tld"
npx convex run admin:setModerator '{"handle":"founder","isModerator":true}'
```

The allow-list can also be set without a command: the `ONBOARDING_ALLOWLIST` environment variable on a Convex deployment takes comma-separated addresses or `@domain` entries. Set it under the project's Default Environment Variables to cover production and every preview.

The UAT test plan is in [`docs/uat/uat-1-test-plan.md`](docs/uat/uat-1-test-plan.md).

## Where to look first

- **Workflow:** [`AGENTS.md`](AGENTS.md) is the single entry point.
- **Always-on rules:** [`.cursor/rules/`](.cursor/rules/).
- **Domain language + MVP scope:** [`app-context/product-engineering.md`](app-context/product-engineering.md).
- **Architecture decisions:** [`docs/adr/`](docs/adr/). ADRs are sequential and dated.
- **Active session plan:** [`tasks/todo.md`](tasks/todo.md). Durable issues live in **Beads** (`bd`), not in markdown.

## Server vs client boundary (read this once)

App Router defaults to **Server Components**. `"use client"` is opt-in, and only when interactivity demands it. Server code reaches Convex through [`lib/convex/server.ts`](lib/convex/server.ts) as the signed-in user; `CONVEX_DEPLOY_KEY`, `RESEND_API_KEY` and other server secrets **must not** be reachable from the client bundle. See [`.cursor/rules/typescript-react.mdc`](.cursor/rules/typescript-react.mdc) for the full rule; `pnpm check:secrets` enforces it in CI.
