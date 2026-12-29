import Link from "next/link"
import { PennantIcon } from "./icons"

type Props = {
  unreadCount?: number
}

// Responsive top chrome.
// Mobile: brand row (wordmark + account) on top, full-width search below.
//   The pennant moves to the bottom tab bar to free space.
// Desktop (lg+): single row — search inline, pennant + account on the right.
export function TopBar({ unreadCount = 3 }: Props) {
  return (
    <header className="sticky top-0 z-30 bg-paper/90 backdrop-blur supports-[backdrop-filter]:bg-paper/75 border-b border-hairline">
      {/* Brand row — visible on all sizes; collapses items at lg+ */}
      <div className="flex items-center gap-3 px-4 lg:px-6 py-3">
        <Link
          href="/"
          className="lg:hidden font-display text-xl text-ink"
        >
          Jettison
        </Link>

        {/* Inline search — desktop only */}
        <div role="search" className="hidden lg:block flex-1 max-w-xl">
          <SearchInput id="global-search-desktop" />
        </div>

        <div className="ml-auto flex items-center gap-1.5 sm:gap-3">
          <Link
            href="/messages"
            aria-label="Messages"
            className="relative inline-flex items-center justify-center h-11 w-11 rounded-full text-secondary hover:bg-card hover:text-ink transition-colors"
          >
            <svg
              viewBox="0 0 24 24"
              aria-hidden="true"
              className="h-5 w-5"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.6"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <rect x="3" y="5" width="18" height="14" rx="2" />
              <path d="M3 7l9 6 9-6" />
            </svg>
            <span
              aria-hidden="true"
              className="absolute top-1.5 right-1.5 h-2 w-2 rounded-full bg-ember"
            />
          </Link>
          <Link
            href="/notifications"
            aria-label={`Notifications, ${unreadCount} unread`}
            className="hidden lg:inline-flex relative items-center justify-center h-11 w-11 rounded-full text-ember hover:bg-card transition-colors"
          >
            <PennantIcon className="h-6 w-6" />
            {unreadCount > 0 ? (
              <span className="absolute top-1 right-1 min-w-5 h-5 px-1 inline-flex items-center justify-center rounded-full bg-ember text-paper text-[11px] font-medium">
                {unreadCount}
              </span>
            ) : null}
          </Link>

          <button
            type="button"
            className="flex items-center gap-1.5 sm:gap-2 pr-2 sm:pr-3 pl-1 py-1 rounded-full bg-card hover:bg-card/70 transition-colors min-h-11"
            aria-label="Account menu"
          >
            <img
              src="/jettison/avatars/maya.jpg"
              alt=""
              className="h-9 w-9 rounded-full object-cover"
            />
            <svg
              aria-hidden="true"
              viewBox="0 0 24 24"
              className="h-3.5 w-3.5 text-secondary"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="M6 9l6 6 6-6" />
            </svg>
          </button>
        </div>
      </div>

      {/* Mobile search row — full-width, larger touch target */}
      <div role="search" className="lg:hidden px-4 pb-3">
        <SearchInput id="global-search-mobile" />
      </div>
    </header>
  )
}

function SearchInput({ id }: { id: string }) {
  return (
    <>
      <label htmlFor={id} className="sr-only">
        Search trips, places, people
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
          id={id}
          type="search"
          placeholder="Search trips, places, people..."
          className="w-full pl-9 pr-4 h-11 rounded-full bg-card text-[15px] text-ink placeholder:text-secondary border border-hairline focus:outline-none focus:ring-2 focus:ring-ember"
        />
      </div>
    </>
  )
}
