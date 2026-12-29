"use client";

import Link from "next/link";
import { useState } from "react";

import { PostTime } from "@/app/_components/post-time";
import { Avatar } from "@/components/jettison/avatar";
import { cx } from "@/lib/cx";
import type { Conversation } from "@/lib/messages";

/** The filter shows once there's something to filter. */
const FILTER_FROM = 6;

export function ConversationList({
  conversations,
  active,
}: {
  conversations: Conversation[];
  active: string | null;
}) {
  const [filter, setFilter] = useState("");
  const wanted = filter.trim().toLowerCase();
  const shown = conversations.filter(
    ({ person, trip }) =>
      person.display_name.toLowerCase().includes(wanted) ||
      person.handle.includes(wanted) ||
      trip?.name.toLowerCase().includes(wanted),
  );
  if (conversations.length === 0) {
    return (
      <p className="rounded-xl border border-hairline bg-paper p-5 text-sm text-secondary">
        No conversations yet. Press New message to start one.
      </p>
    );
  }
  return (
    <>
      {conversations.length >= FILTER_FROM ? (
        <input
          type="search"
          aria-label="Search conversations"
          placeholder="Search conversations"
          value={filter}
          onChange={(event) => setFilter(event.target.value)}
          className="h-11 w-full rounded-full border border-hairline bg-card px-4 text-ink placeholder:text-secondary focus-visible:outline-2 focus-visible:outline-ember"
        />
      ) : null}
      {shown.length === 0 ? <p className="text-sm text-secondary">No one by that name.</p> : null}
      <ul className="flex flex-col gap-1.5">
        {shown.map(({ person, last, last_is_own, trip, unread, updated_at }) => (
          <li key={person.id}>
            <Link
              href={`/messages/${person.handle}`}
              aria-current={person.handle === active ? "page" : undefined}
              className={cx(
                "flex min-h-[68px] items-center gap-3 rounded-xl border px-3 py-3",
                person.handle === active
                  ? "border-ember/40 bg-card"
                  : "border-hairline bg-paper hover:border-ember/40",
              )}
            >
              <Avatar id={person.id} name={person.display_name} src={person.avatar_url} />
              <span className="min-w-0 flex-1">
                <span className="flex items-baseline justify-between gap-2">
                  <span className="truncate font-display leading-tight text-ink">{person.display_name}</span>
                  <span className="shrink-0 text-xs text-secondary">
                    <PostTime createdAt={updated_at} />
                  </span>
                </span>
                {trip ? <span className="block truncate text-xs font-medium text-ink">{trip.name}</span> : null}
                <span className={cx("block truncate text-sm", unread > 0 ? "font-medium text-ink" : "text-secondary")}>
                  {last_is_own ? "You: " : ""}
                  {last}
                </span>
              </span>
              {unread > 0 && person.handle !== active ? (
                <span className="inline-flex h-6 min-w-6 shrink-0 items-center justify-center rounded-full bg-ember-deep px-1.5 text-xs font-medium text-paper">
                  {unread}
                  <span className="sr-only"> unread</span>
                </span>
              ) : null}
            </Link>
          </li>
        ))}
      </ul>
    </>
  );
}
