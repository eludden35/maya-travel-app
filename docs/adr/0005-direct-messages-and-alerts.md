# ADR 0005: Direct messages and in-app alerts

- **Status:** Accepted
- **Date:** 2026-12-29
- **Deciders:** Founder (who can write, in-app only); engineering (the rest)

## Decision

- **Anyone can write to anyone** unless one of them blocked the other (founder, 2026-12-29). The v0 copy limited it to mutual follows and trip-mates; the founder's answer wins.
- **One-to-one only.** Two people have one conversation, found by their sorted ids.
- **After a block** the history stays readable to both, and nothing new can be sent. With no history, the person looks like they don't exist, so a block isn't revealed.
- **Moderators can't read conversations.** They see a message only when one of the two reports it, as a copy.
- **A message can name a trip** only when both people are on it.
- **Alerts are in-app only**, written in the same transaction as the event. Unread ones about the same thing fold into one line. They never hold an amount.
- **Saving a post tells nobody.** It's a bookmark.
- **Screens poll instead of subscribing.** An open conversation asks every 4 seconds and the badges every minute, only while the page is visible.

## Why polling

The plan was a live Convex client in the browser. That needs the access token in browser code and a socket we can't exercise in the test setup. Polling keeps the token in its httpOnly cookie and is covered by the browser tests. Moving to subscriptions later changes one hook (`use-polling.ts`), not the data.

## Consequences

- A message can take up to 4 seconds to appear.
- Each open conversation makes about 15 requests a minute. Revisit if usage makes that expensive.
