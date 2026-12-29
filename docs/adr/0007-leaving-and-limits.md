# ADR 0007: Deleting an account, exporting data and the sign-in email cap

- **Status:** Accepted
- **Date:** 2026-12-29

## Decision

- **A trip has to be settled before its member can delete their account.** Otherwise the others lose track of who owes what.
- **Expenses and payments stay** on shared trips, without a name. Everything else the person made is deleted: first their profile, which hides the rest at once, then the rest in batches (`account.purge`).
- **Trips they organize pass to whoever has been on them longest**, and their invite links stop working. Trips with nobody else on them are deleted.
- **A deleted person's conversations go for both people.** There is nobody left to open them with.
- **Reports survive, unnamed,** so moderators keep what was reported.
- **The export is one JSON file** with the person's own content, and other people only by handle. It stops at 2,000 rows of a kind.
- **Sign-in emails are capped at 500 a day,** of which 100 may go to addresses that have never signed in. Strangers using up their share can't lock out the people already here. The limits are in `convex/emailCode/challenges.ts`; keep them under what the Resend plan allows.

## Consequences

- Other people's alerts keep a bare id of a deleted person for up to 90 days, and a report on their profile keeps it for good. It leads nowhere and is never shown.
- Anyone who saved a photo's address before it was deleted loses it, because the file goes too.
