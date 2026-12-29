import "server-only";

import { api } from "@/convex/_generated/api";
import { readQuery, runMutation } from "@/lib/convex/server";
import { statusResult, type Failure } from "@/lib/rpc-result";

/** Direct messages, backed by convex/messages.ts (ADR 0005). */

export type Person = { id: string; handle: string; display_name: string; avatar_url: string | null };

export type Conversation = {
  person: Person;
  last: string;
  last_is_own: boolean;
  trip: { id: string; name: string } | null;
  unread: number;
  updated_at: string;
};

export type Message = {
  id: string;
  body: string;
  is_own: boolean;
  trip: { id: string; name: string } | null;
  taken_down: boolean;
  reported_by_me: boolean;
  created_at: string;
};

export type Thread = {
  person: Person;
  messages: Message[];
  has_older: boolean;
  can_write: boolean;
  shared_trips: { id: string; name: string }[];
};

export type SendMessageResult =
  | { ok: true }
  | {
      ok: false;
      error:
        | "not_found"
        | "unavailable"
        | "invalid_body"
        | "invalid_trip"
        | "rate_limited"
        | "unauthorized"
        | "unknown";
    };

const SEND_ERRORS: readonly Failure<SendMessageResult>[] = [
  "not_found",
  "unavailable",
  "invalid_body",
  "invalid_trip",
  "rate_limited",
  "unauthorized",
];

export async function listConversations(): Promise<Conversation[]> {
  return await readQuery(api.messages.inbox, {}, "listConversations");
}

/** `null` when there's nobody by that handle to write to. */
export async function getThread(handle: string, before: string | null): Promise<Thread | null> {
  return await readQuery(api.messages.thread, { handle, before }, "getThread");
}

export async function listPeopleToWrite(): Promise<Person[]> {
  return await readQuery(api.messages.suggestions, {}, "listPeopleToWrite");
}

export async function sendMessage(
  handle: string,
  body: string,
  tripId: string | null,
): Promise<SendMessageResult> {
  const status = await runMutation(api.messages.send, { handle, body, tripId }, "sendMessage");
  return statusResult("sendMessage", status, SEND_ERRORS);
}

export async function markThreadRead(handle: string): Promise<void> {
  await runMutation(api.messages.markRead, { handle }, "markThreadRead");
}

/** Unsend one of the caller's own messages. */
export async function removeMessage(messageId: string): Promise<boolean> {
  const status = await runMutation(api.messages.remove, { messageId }, "removeMessage");
  // Already gone counts as gone.
  return status === "ok" || status === "not_found";
}
