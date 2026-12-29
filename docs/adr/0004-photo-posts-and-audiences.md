# ADR 0004: Photo posts, audiences and reports

- **Status:** Accepted
- **Date:** 2026-12-29
- **Deciders:** Founder (photo review, audiences); engineering (the rest)
- **Changes:** ADR 0002's strict pre-moderation of images

## Context

The MVP is the full v0 design, which is built around photo postcards. ADR 0002 kept every image invisible until a moderator approved it. With one moderator that would leave postcards unseen for hours on a trip.

## Decision

- **Photos show at once and are reviewed when reported** (founder, 2026-12-29). The approval queue is gone.
- **Three open reports from different people hide a post** until a moderator decides. Dismissing enough of them brings it back.
- **One table for posts.** A trip note is a post without photos, so `tripPosts` gained fields and nothing had to be migrated.
- **Audiences:** the trip, plus the author's followers, or everyone signed in. "Everyone" works only on a public trip, and stops working if the trip stops being public.
- **One rule decides who sees a post:** `canSeePost` in `convex/lib/posts.ts`. Every read, comment and reaction goes through it.
- **A post never reveals a private or unlisted trip.** Someone who may see the post but not the trip gets no trip name or link.
- **Uploads are cleaned twice.** The browser shrinks a photo, which also fits it under Vercel's request limit; the server re-encodes it, which removes EXIF and location. Unused uploads are deleted after a day.

## Consequences

- A harmful photo can be seen until people report it. That's acceptable while Jettison is invite-only; revisit before opening it up. There is no automated scanning.
- Photo addresses are unguessable but don't expire. Someone who saved one keeps it until the post is deleted.
- Public content needs a signed-in viewer. The v0 copy says "Anyone on Jettison", and it keeps crawlers out for now.
