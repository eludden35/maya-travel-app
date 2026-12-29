"use client"

import type { ReactNode } from "react"
import { usePathname } from "next/navigation"
import { AppShell } from "@/components/jettison/app-shell"
import { ConversationRow } from "@/components/jettison/conversation-row"
import { PaperPlaneIcon } from "@/components/jettison/icons"
import { conversations, totalUnread } from "@/lib/dm-data"
import { cn } from "@/lib/utils"

export default function MessagesLayout({ children }: { children: ReactNode }) {
  const pathname = usePathname()
  const activeSlug =
    pathname && pathname.startsWith("/messages/")
      ? pathname.split("/")[2]
      : undefined
  const onThread = Boolean(activeSlug)

  return (
    <AppShell unreadCount={3} mobileExtras={null}>
      <div className="grid lg:grid-cols-[minmax(0,400px)_minmax(0,1fr)] xl:grid-cols-[minmax(0,440px)_minmax(0,1fr)] gap-6 items-start">
        {/* Inbox column — always rendered; hidden on mobile when a thread is open */}
        <section
          aria-label="Conversations"
          className={cn(
            "max-w-2xl lg:max-w-none lg:sticky lg:top-6",
            onThread ? "hidden lg:block" : "block",
          )}
        >
          <header className="mb-5 flex items-end justify-between gap-3">
            <div>
              <h1 className="font-display text-[28px] sm:text-3xl text-ink leading-tight">
                Messages
              </h1>
              <p className="text-sm text-secondary mt-1">
                {totalUnread > 0
                  ? `${totalUnread} unread · trip notes only`
                  : "All caught up · trip notes only"}
              </p>
            </div>
            <button
              type="button"
              aria-label="New message"
              className="inline-flex items-center gap-2 rounded-full bg-ember px-4 py-2.5 text-sm font-medium text-paper hover:bg-ember/90 min-h-11"
            >
              <PaperPlaneIcon className="h-4 w-4" />
              <span className="hidden sm:inline">New note</span>
            </button>
          </header>

          {/* Search */}
          <div role="search" className="mb-4">
            <label htmlFor="dm-search" className="sr-only">
              Search conversations
            </label>
            <div className="relative">
              <span
                aria-hidden="true"
                className="absolute left-3 top-1/2 -translate-y-1/2 text-secondary"
              >
                <svg
                  viewBox="0 0 24 24"
                  className="h-4 w-4"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.8"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <circle cx="11" cy="11" r="7" />
                  <path d="M20 20l-3.5-3.5" />
                </svg>
              </span>
              <input
                id="dm-search"
                type="search"
                placeholder="Search conversations"
                className="w-full pl-9 pr-4 h-11 rounded-full bg-card text-[15px] text-ink placeholder:text-secondary border border-hairline focus:outline-none focus:ring-2 focus:ring-ember"
              />
            </div>
          </div>

          {/* Privacy notice */}
          <div className="flex items-start gap-3 rounded-lg bg-card/60 px-3.5 py-3 mb-4">
            <svg
              viewBox="0 0 24 24"
              className="h-5 w-5 shrink-0 text-secondary mt-0.5"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.6"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <circle cx="9" cy="8" r="3" />
              <path d="M3 19c0-3 3-5 6-5s6 2 6 5" />
              <circle cx="17" cy="9" r="2.5" />
              <path d="M14 19c0-2 2-4 5-4" />
            </svg>
            <p className="text-xs text-secondary leading-relaxed">
              You can write to people you both follow, share a trip with, or
              have a join request with.
            </p>
          </div>

          {/* Conversation list */}
          <ul className="flex flex-col gap-1.5">
            {conversations.map((c) => (
              <li key={c.handle}>
                <ConversationRow
                  conversation={c}
                  active={c.handle === activeSlug}
                />
              </li>
            ))}
          </ul>
        </section>

        {/* Right pane — empty state at /messages, thread at /messages/[slug] */}
        <section
          aria-label="Conversation"
          className={cn("min-w-0", onThread ? "block" : "hidden lg:block")}
        >
          {children}
        </section>
      </div>
    </AppShell>
  )
}
