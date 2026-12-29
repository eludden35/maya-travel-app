"use client";

import Link from "next/link";
import { useCallback, useEffect, useId, useRef, useState, useTransition } from "react";

import { removeMessageAction, sendMessageAction } from "@/app/_actions/messages-actions";
import { ConfirmAction } from "@/app/_components/confirm-action";
import { PostTime } from "@/app/_components/post-time";
import { ReportButton } from "@/app/_components/report-button";
import { Avatar } from "@/components/jettison/avatar";
import { BackIcon, SendIcon } from "@/components/jettison/icons";
import { refreshUnread } from "@/components/jettison/unread-badges";
import { usePolling } from "@/components/jettison/use-polling";
import { cx } from "@/lib/cx";
import type { Message, Thread } from "@/lib/messages";
import { MESSAGE_MAX } from "@/lib/post-fields";

const POLL_MS = 4000;

/**
 * An open conversation. New messages arrive every few seconds while it's on
 * screen (`GET /api/messages/[handle]`); a page of older ones stays still.
 */
export function ThreadView({ initial, live }: { initial: Thread; live: boolean }) {
  const [thread, setThread] = useState(initial);
  const { person, messages } = thread;
  const url = `/api/messages/${person.handle}`;
  const end = useRef<HTMLDivElement>(null);
  const newest = messages.at(-1)?.id;
  const newestIsTheirs = messages.at(-1)?.is_own === false;

  const refresh = usePolling(async (signal) => {
    if (!live) return;
    const response = await fetch(url, { signal });
    if (response.ok) setThread((await response.json()) as Thread);
  }, POLL_MS);

  // Follow the conversation down as it grows.
  useEffect(() => {
    if (live) end.current?.scrollIntoView({ block: "end" });
  }, [live, newest]);

  // Read, once it's on screen.
  useEffect(() => {
    if (!live || !newestIsTheirs) return;
    const seen = () => {
      if (document.visibilityState !== "visible") return;
      void fetch(url, { method: "POST" }).then(refreshUnread, () => {});
    };
    seen();
    document.addEventListener("visibilitychange", seen);
    return () => document.removeEventListener("visibilitychange", seen);
  }, [live, url, newest, newestIsTheirs]);

  return (
    <section aria-labelledby="with" className="flex min-h-[calc(100dvh-14rem)] flex-col rounded-xl border border-hairline bg-paper">
      <header className="flex items-center gap-2 border-b border-hairline px-3 py-2 sm:px-4">
        <Link
          href="/messages"
          aria-label="All messages"
          className="-ml-1 inline-flex h-11 w-11 items-center justify-center rounded-full text-secondary hover:bg-card hover:text-ink lg:hidden"
        >
          <BackIcon />
        </Link>
        <Link href={`/profile/${person.handle}`} className="group flex min-h-11 min-w-0 items-center gap-3">
          <Avatar id={person.id} name={person.display_name} src={person.avatar_url} />
          <span className="min-w-0">
            <h2 id="with" className="truncate font-display text-lg leading-tight text-ink group-hover:text-ember-deep">
              {person.display_name}
            </h2>
            <span className="block truncate text-xs text-secondary">@{person.handle}</span>
          </span>
        </Link>
      </header>

      <div className="flex flex-1 flex-col justify-end gap-1 px-3 py-4 sm:px-4">
        {thread.has_older && messages[0] ? (
          <Link
            href={`/messages/${person.handle}?before=${messages[0].id}`}
            className="inline-flex min-h-11 items-center self-center px-4 text-sm text-secondary underline underline-offset-4 hover:text-ink"
          >
            Show older messages
          </Link>
        ) : null}
        {messages.length === 0 ? (
          <p className="py-10 text-center text-sm text-secondary">
            {thread.can_write ? `Say hello to ${person.display_name}.` : "Nothing here."}
          </p>
        ) : (
          <ol className="flex flex-col gap-3" aria-label="Messages">
            {messages.map((message) => (
              <li key={message.id}>
                <Bubble message={message} person={person} onRemoved={refresh} />
              </li>
            ))}
          </ol>
        )}
        <p className="sr-only" aria-live="polite">
          {newest !== initial.messages.at(-1)?.id && newestIsTheirs
            ? `${person.display_name}: ${messages.at(-1)!.body}`
            : ""}
        </p>
        <div ref={end} className="scroll-mb-64" />
      </div>

      {!live ? (
        <Link
          href={`/messages/${person.handle}`}
          className="border-t border-hairline py-3 text-center text-sm text-ink underline underline-offset-4"
        >
          Back to the latest messages
        </Link>
      ) : thread.can_write ? (
        <Composer thread={thread} onSent={refresh} />
      ) : (
        <p className="border-t border-hairline px-4 py-4 text-center text-sm text-secondary">
          You can&apos;t message this person.
        </p>
      )}
    </section>
  );
}

function Bubble({
  message,
  person,
  onRemoved,
}: {
  message: Message;
  person: Thread["person"];
  onRemoved: () => void;
}) {
  const own = message.is_own;
  return (
    <div className={cx("flex flex-col", own ? "items-end" : "items-start")}>
      <div
        className={cx(
          "max-w-[85%] rounded-2xl px-4 py-2.5",
          own ? "rounded-br-sm bg-ember-soft" : "rounded-bl-sm bg-card",
        )}
      >
        <span className="sr-only">{own ? "You" : person.display_name}: </span>
        {message.trip ? (
          <Link
            href={`/trips/${message.trip.id}`}
            className="mb-1 block text-xs font-medium text-ink underline decoration-ember underline-offset-2"
          >
            About {message.trip.name}
          </Link>
        ) : null}
        <p className="leading-relaxed whitespace-pre-line wrap-anywhere text-ink">{message.body}</p>
        {message.taken_down ? (
          <p className="mt-1 text-xs text-error">Taken down after a report. Only you can see it.</p>
        ) : null}
      </div>
      <div className="flex items-center text-xs text-secondary">
        <span className="px-1">
          <PostTime createdAt={message.created_at} />
        </span>
        {own ? (
          <ConfirmAction
            action={async () => {
              const state = await removeMessageAction(person.handle, message.id);
              if (state.error === null) onRemoved();
              return state;
            }}
            trigger="Unsend"
            triggerAriaLabel="Unsend your message"
            triggerClassName="h-11 rounded-md px-2 text-xs hover:text-error"
            title="Unsend this message?"
            body={`It disappears for you and ${person.display_name}, who may have read it already.`}
            confirmLabel="Unsend"
            pendingLabel="Unsending…"
            cancelLabel="Keep it"
          />
        ) : (
          <ReportButton
            target="message"
            id={message.id}
            what="message"
            authorName={person.display_name}
            reported={message.reported_by_me}
            small
          />
        )}
      </div>
    </div>
  );
}

function Composer({ thread, onSent }: { thread: Thread; onSent: () => void }) {
  const [body, setBody] = useState("");
  const [tripId, setTripId] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const id = useId();
  const { person, shared_trips: trips } = thread;

  const send = useCallback(() => {
    if (body.trim() === "") return;
    start(async () => {
      const problem = await sendMessageAction(person.handle, body, tripId || null).catch(
        () => "It didn't send. Check your connection and try again.",
      );
      setError(problem);
      if (problem === null) {
        setBody("");
        onSent();
      }
    });
  }, [body, tripId, person.handle, onSent]);

  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        send();
      }}
      className="sticky bottom-(--tab-bar) flex flex-col gap-2 rounded-b-xl border-t border-hairline bg-paper p-3 sm:px-4 lg:bottom-0"
    >
      {error ? (
        <p id={`${id}-error`} role="alert" className="text-sm text-error">
          {error}
        </p>
      ) : null}
      {trips.length > 0 ? (
        <label className="flex items-center gap-2 text-sm text-secondary">
          About
          <select
            value={tripId}
            onChange={(event) => setTripId(event.target.value)}
            className="h-11 min-w-0 flex-1 rounded-md border border-hairline bg-paper px-2 text-ink focus-visible:outline-2 focus-visible:outline-ember"
          >
            <option value="">nothing in particular</option>
            {trips.map((trip) => (
              <option key={trip.id} value={trip.id}>
                {trip.name}
              </option>
            ))}
          </select>
        </label>
      ) : null}
      <div className="flex items-end gap-2">
        <textarea
          aria-label={`Message ${person.display_name}`}
          aria-describedby={error ? `${id}-error` : undefined}
          rows={2}
          maxLength={MESSAGE_MAX}
          value={body}
          onChange={(event) => setBody(event.target.value)}
          onKeyDown={(event) => {
            // Enter sends from a keyboard; on a touch screen it's a new line.
            const typed = window.matchMedia("(pointer: fine)").matches;
            if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing && typed) {
              event.preventDefault();
              if (!pending) send();
            }
          }}
          className="max-h-40 min-w-0 flex-1 resize-none rounded-md border border-hairline bg-paper p-3 leading-relaxed text-ink field-sizing-content focus-visible:outline-2 focus-visible:outline-ember"
        />
        <button
          type="submit"
          aria-label="Send"
          disabled={pending || body.trim() === ""}
          className="inline-flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-ember-deep text-paper hover:bg-ember-deep/90 disabled:opacity-60"
        >
          <SendIcon />
        </button>
      </div>
    </form>
  );
}
