import "server-only";

import { api } from "@/convex/_generated/api";
import { readQuery, runMutation } from "@/lib/convex/server";
import { statusResult, type Failure } from "@/lib/rpc-result";

/** Asking to join a public trip, backed by convex/joinRequests.ts. */

export type JoinStanding = "none" | "open" | "declined" | "closed";

export type JoinRequest = {
  id: string;
  profile_id: string;
  handle: string;
  display_name: string;
  avatar_url: string | null;
  note: string | null;
  created_at: string;
};

export type JoinResult =
  | { ok: true }
  | {
      ok: false;
      error:
        | "not_found"
        | "already_member"
        | "already_asked"
        | "already_decided"
        | "declined"
        | "invalid_note"
        | "rate_limited"
        | "unauthorized"
        | "unknown";
    };

const JOIN_ERRORS: readonly Failure<JoinResult>[] = [
  "not_found",
  "already_member",
  "already_asked",
  "already_decided",
  "declined",
  "invalid_note",
  "rate_limited",
  "unauthorized",
];

/** Where the viewer stands with a trip they're not on. */
export async function getJoinStanding(tripId: string): Promise<JoinStanding> {
  return await readQuery(api.joinRequests.mine, { tripId }, "getJoinStanding");
}

/** Waiting for an answer, oldest first. Empty for anyone but the organizer. */
export async function listJoinRequests(tripId: string): Promise<JoinRequest[]> {
  return await readQuery(api.joinRequests.list, { tripId }, "listJoinRequests");
}

export async function askToJoin(tripId: string, note: string | null): Promise<JoinResult> {
  const status = await runMutation(api.joinRequests.ask, { tripId, note }, "askToJoin");
  return statusResult("askToJoin", status, JOIN_ERRORS);
}

export async function withdrawJoinRequest(tripId: string): Promise<JoinResult> {
  const status = await runMutation(api.joinRequests.withdraw, { tripId }, "withdrawJoinRequest");
  return statusResult("withdrawJoinRequest", status, JOIN_ERRORS);
}

export async function decideJoinRequest(requestId: string, accept: boolean): Promise<JoinResult> {
  const status = await runMutation(api.joinRequests.decide, { requestId, accept }, "decideJoinRequest");
  return statusResult("decideJoinRequest", status, JOIN_ERRORS);
}
