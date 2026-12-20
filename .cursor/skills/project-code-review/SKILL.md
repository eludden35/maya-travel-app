---
name: project-code-review
description: Code-review lens for this repo — structured review across correctness, security (especially auth, payments, PII), maintainability, tests, and performance, with a clear output format and Bead linkage. Use before declaring a non-trivial change done, when reviewing a PR or diff, when the user asks for a code review, or when wrapping up a chunk and writing the Review section in tasks/todo.md. Pairs with project-review-checklist-ts.mdc and convex-security.mdc.
---

# Project code review

This skill expresses the **code-review lens** from `project-team-lenses.mdc`. The `.mdc` review rules are the **gate** (mandatory checklist when touching globs); this skill is the **method** (how to think and how to write the review).

## When to invoke

- Before opening or merging a PR.
- Before marking a chunk done in `tasks/todo.md`.
- When the user says "review this", "look at this diff", or asks for a security/perf pass.

## Approach

Walk the diff once for each lens below. For each finding, note **which file/line** and **why it matters** — never "looks good" without evidence.

### 1. Correctness

- Does the code do what the chunk's acceptance criteria say?
- Edge cases: empty inputs, zero-amount expenses, members removed mid-trip, currencies that don't match, network errors mid-flow.
- Async paths handle rejection; promises are awaited where the result matters.
- No silent `any`/`unknown` on data crossing trust boundaries (DB rows, API payloads, user input).

### 2. Security (heightened bar — money + PII)

Pay extra attention here:

- **Auth boundary.** Every Convex function that reads private data or writes anything derives the caller from `currentUserId(ctx)` and checks membership/role itself (there is no RLS behind it). Never trust client-supplied IDs (`organizerId` in a request body) as identity.
- **Secrets.** `CONVEX_DEPLOY_KEY`, the Resend key and any other secret live only server-side (Vercel/CI or the Convex deployment). No `"use client"` import path leads to them or to `lib/convex/*`.
- **Payments.** Webhook handlers verify signatures, dedupe on idempotency keys, and never trust amounts from the client — server re-fetches from the provider.
- **PII.** Don't log emails, full names, payment identifiers, or full webhook bodies. Redact or omit.
- **Schema changes.** New fields `v.optional(...)` first; every read path has an index; deletes that cascade are explicit in the mutation and tested; ids from clients go through `normalizeId`.

### 3. Maintainability

- Names match the domain (`Trip`, `Member`, `Expense`, `Share`, `Payout` — see `project-domain`).
- Functions are focused; no 200-line god-functions.
- Side effects are obvious from the call site, not buried.
- Existing patterns reused over inventing new ones — surface the deviation if you must invent.

### 4. Tests

The bar scales with risk. CI (`.github/workflows/ci.yml`) runs all three runners on every PR.

| Risk | Runner | Required evidence |
|------|--------|-------------------|
| **Money math, webhook handler** | Vitest (`pnpm test`) | Targeted tests **must** exist and pass. Arithmetic gets property-style tests: shares sum to the amount across many amounts × member counts. |
| **Domain logic with branches** | Vitest (`pnpm test`) | Targeted tests for the branches. |
| **Convex function** | `convex-test` (`pnpm test:convex`, `convex/*.test.ts`) | Tests **must** call each new or changed function as anonymous and as two signed-in users and cover every refusal status. Money reads: non-members, followers and public-trip viewers get nothing. |
| **Auth flow, user flow** | Playwright (`pnpm test:e2e`, mobile viewport, `e2e/`) | A smoke test of the flow **must** exist and pass. |
| **Pure UI restyle** | None required | Manual repro or screenshot in the PR description or the `tasks/todo.md` Review; add a Playwright check if a flow changes. |
| **Trivial copy/typo** | None | Spot check. |

### 5. Performance

- No N+1 queries (joins or batched fetches over loops).
- No unbounded list rendering without pagination/virtualization plan.
- No large libraries pulled into the client bundle for trivial use (e.g. importing a date library to format one timestamp).
- Server-rendered paths don't fan out to many sequential awaits when they could parallelize.

## Output format

Prefer this structure when writing the review:

```markdown
## Summary
One paragraph: what changed, what risk class it falls into.

## Blocking
- 🔴 file:line — what's wrong, why it blocks, suggested fix (or Bead ID if filed).

## Suggestions
- 🟡 file:line — improvement that isn't blocking.

## Nice to have
- 🟢 file:line — optional polish.

## Verified
- Acceptance bullets walked: ✅ / ❌
- Tests run: <command + result>
- Manual repro: <steps if applicable>
```

Use **Bead IDs** for any non-blocking finding that won't be fixed in this chunk — don't drop them on the floor.

## When closing a chunk

For the `tasks/todo.md` Review section, paste:

- Lenses applied (Architecture / PM / UI/UX / Code review — which ones).
- Evidence (commands run, screenshots, repro).
- Follow-ups as **Bead IDs** (not free-form TODOs).
- A pointer to `tasks/lessons.md` if you appended a lesson.

No "done" without that section filled in.
