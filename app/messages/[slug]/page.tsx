import Link from "next/link"
import { notFound } from "next/navigation"
import { getConversationByHandle, currentUser } from "@/lib/dm-data"
import { PaperPlaneIcon } from "@/components/jettison/icons"
import { cn } from "@/lib/utils"

export default async function MessageThreadPage({
  params,
}: {
  params: Promise<{ slug: string }>
}) {
  const { slug } = await params
  const conv = getConversationByHandle(slug)
  if (!conv) notFound()

  const firstName = conv.name.split(" ")[0]

  return (
    <div className="rounded-xl border border-hairline bg-paper flex flex-col min-h-[600px]">
      {/* Thread header */}
      <header className="flex items-center gap-3 border-b border-hairline px-4 sm:px-5 py-3 sticky top-0 z-10 bg-paper/95 backdrop-blur rounded-t-xl">
        <Link
          href="/messages"
          aria-label="Back to messages"
          className="lg:hidden inline-flex h-9 w-9 items-center justify-center rounded-full text-ink hover:bg-card -ml-1"
        >
          <svg
            viewBox="0 0 24 24"
            aria-hidden="true"
            className="h-5 w-5"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d="M15 18l-6-6 6-6" />
          </svg>
        </Link>
        <img
          src={conv.member.avatar || "/placeholder.svg"}
          alt=""
          className="h-9 w-9 rounded-full object-cover ring-2 ring-paper border border-hairline"
        />
        <div className="min-w-0 flex-1">
          <p className="font-display text-base sm:text-lg text-ink leading-tight truncate">
            {conv.name}
          </p>
          {conv.tripName ? (
            <p className="text-xs text-secondary truncate">
              <span className="text-ember" aria-hidden="true">
                ●
              </span>{" "}
              {conv.tripName}
            </p>
          ) : null}
        </div>
        <button
          type="button"
          aria-label="Conversation options"
          className="inline-flex h-9 w-9 items-center justify-center rounded-full text-ink hover:bg-card"
        >
          <svg
            viewBox="0 0 24 24"
            aria-hidden="true"
            className="h-5 w-5"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
          >
            <circle cx="5" cy="12" r="1.4" />
            <circle cx="12" cy="12" r="1.4" />
            <circle cx="19" cy="12" r="1.4" />
          </svg>
        </button>
      </header>

      {/* Trip privacy notice — matches inbox card style */}
      <div className="px-4 sm:px-5 pt-4">
        <div className="flex items-start gap-3 rounded-lg bg-card/60 px-3.5 py-3 text-xs leading-relaxed text-secondary">
          <svg
            viewBox="0 0 24 24"
            aria-hidden="true"
            className="h-5 w-5 shrink-0 mt-0.5 text-secondary"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.6"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d="M17 11V7a5 5 0 0 0-10 0v4" />
            <rect x="5" y="11" width="14" height="10" rx="2" />
          </svg>
          <p>
            You and {firstName} share{" "}
            <strong className="text-ink">{conv.tripName}</strong>. Trip notes
            stay between the two of you.
          </p>
        </div>
      </div>

      {/* "Today" divider */}
      <div className="px-4 sm:px-5 py-4 flex items-center gap-3 text-[11px] text-secondary uppercase tracking-wider">
        <span className="h-px flex-1 bg-hairline" />
        <span>Today</span>
        <span className="h-px flex-1 bg-hairline" />
      </div>

      {/* Messages */}
      <ol className="flex-1 flex flex-col gap-4 px-4 sm:px-5 pb-4">
        {conv.thread.map((m) => {
          const author = m.fromMe ? currentUser : conv.member
          return (
            <li key={m.id} className="max-w-[88%] sm:max-w-[78%] self-start">
              <article
                className={cn(
                  "relative rounded-xl border border-hairline p-4 shadow-[0_1px_0_rgba(31,28,24,0.04)]",
                  m.fromMe ? "bg-paper" : "bg-card",
                )}
              >
                <header className="flex items-center justify-between gap-3 mb-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <img
                      src={author.avatar || "/placeholder.svg"}
                      alt=""
                      className="h-7 w-7 rounded-full object-cover"
                    />
                    <span className="font-medium text-sm text-ink truncate">
                      {m.fromMe ? "You" : author.name}
                    </span>
                  </div>
                  <span className="text-xs text-secondary tabular-nums shrink-0">
                    {m.time}
                  </span>
                </header>
                <p className="text-[15px] leading-relaxed text-ink whitespace-pre-line">
                  {m.text}
                </p>
                {m.stamp ? (
                  <span
                    aria-hidden="true"
                    className="absolute -top-2 -right-2 rotate-6 rounded border-2 border-ember/70 bg-paper px-2 py-1 text-[10px] font-bold tracking-wider text-ember/90 leading-tight text-center"
                  >
                    {m.stamp.label}
                    {m.stamp.sub ? (
                      <>
                        <br />
                        {m.stamp.sub}
                      </>
                    ) : null}
                  </span>
                ) : null}
              </article>
            </li>
          )
        })}
      </ol>

      {/* Composer — sticky to viewport bottom; lifted above mobile tab bar */}
      <div className="sticky bottom-[calc(64px+env(safe-area-inset-bottom)+8px)] lg:bottom-4 z-10 mx-4 sm:mx-5 mb-4 mt-2 rounded-xl border border-hairline bg-card/95 backdrop-blur p-3 shadow-[0_-2px_24px_-12px_rgba(31,28,24,0.25)]">
        <label htmlFor="composer" className="sr-only">
          Write a trip note
        </label>
        <textarea
          id="composer"
          rows={1}
          placeholder={`Write a trip note to ${firstName}...`}
          className="w-full resize-none bg-transparent text-[15px] text-ink placeholder:text-secondary focus:outline-none min-h-9"
        />
        <div className="mt-2 flex items-center gap-1">
          <button
            type="button"
            aria-label="Attach photo"
            className="h-9 w-9 inline-flex items-center justify-center rounded-full text-secondary hover:bg-paper hover:text-ink"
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
              <rect x="3" y="3" width="18" height="18" rx="2" />
              <circle cx="9" cy="9" r="2" />
              <path d="M21 15l-5-5L5 21" />
            </svg>
          </button>
          <button
            type="button"
            aria-label="Tag a place"
            className="h-9 w-9 inline-flex items-center justify-center rounded-full text-secondary hover:bg-paper hover:text-ink"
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
              <path d="M12 21s7-7.5 7-12a7 7 0 1 0-14 0c0 4.5 7 12 7 12z" />
              <circle cx="12" cy="9" r="2.5" />
            </svg>
          </button>
          <button
            type="button"
            aria-label="Tag a moment"
            className="h-9 w-9 inline-flex items-center justify-center rounded-full text-secondary hover:bg-paper hover:text-ink"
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
              <path d="M20 12V7a2 2 0 0 0-2-2h-5l-2-2H6a2 2 0 0 0-2 2v10a2 2 0 0 0 2 2h6" />
              <path d="M16 16l2 2 4-4" />
            </svg>
          </button>
          <button
            type="button"
            className="ml-auto inline-flex items-center gap-2 rounded-full bg-ember px-4 py-2 text-sm font-medium text-paper hover:bg-ember/90 min-h-9"
          >
            <PaperPlaneIcon className="h-4 w-4" />
            <span className="hidden sm:inline">Send</span>
          </button>
        </div>
      </div>
    </div>
  )
}
