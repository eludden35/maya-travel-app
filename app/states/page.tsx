import Link from "next/link"
import { AppShell } from "@/components/jettison/app-shell"
import { PaperPlaneIcon } from "@/components/jettison/icons"

function StateCard({
  icon,
  title,
  description,
  action,
  variant = "default",
}: {
  icon: React.ReactNode
  title: string
  description: React.ReactNode
  action?: React.ReactNode
  variant?: "default" | "airmail" | "rejected"
}) {
  const wrap =
    variant === "airmail"
      ? "rounded-xl bg-paper p-[2px] bg-[repeating-linear-gradient(45deg,_var(--color-ember)_0_8px,_transparent_8px_16px,_var(--color-info)_16px_24px,_transparent_24px_32px)] shadow-[0_4px_16px_-12px_rgba(122,95,60,0.3)]"
      : variant === "rejected"
        ? "rounded-xl border border-error/30 bg-paper relative overflow-hidden shadow-[0_4px_16px_-12px_rgba(184,54,46,0.3)]"
        : "rounded-xl border border-hairline bg-paper hover:border-ember/30 transition-colors"

  const inner =
    variant === "airmail"
      ? "rounded-[10px] bg-paper px-4 sm:px-5 py-4"
      : "px-4 sm:px-5 py-4"

  return (
    <div className={wrap}>
      <div className={inner}>
        <div className="flex items-center gap-4">
          <div className="h-12 w-12 sm:h-14 sm:w-14 shrink-0 inline-flex items-center justify-center">
            {icon}
          </div>
          <div className="min-w-0 flex-1">
            <p className="font-display text-base sm:text-lg text-ink leading-tight">
              {title}
            </p>
            <div className="text-sm text-secondary mt-0.5 leading-relaxed">
              {description}
            </div>
          </div>
          {action ? <div className="shrink-0">{action}</div> : null}
        </div>
      </div>
    </div>
  )
}

function ChevronRight() {
  return (
    <svg
      viewBox="0 0 24 24"
      aria-hidden="true"
      className="h-5 w-5 text-secondary"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M9 6l6 6-6 6" />
    </svg>
  )
}

export default function StatesPage() {
  return (
    <AppShell unreadCount={3} mobileExtras={null}>
      <div className="max-w-3xl mx-auto">
        <header className="flex items-center justify-between gap-3 mb-5">
          <Link
            href="/"
            aria-label="Back"
            className="h-10 w-10 inline-flex items-center justify-center rounded-full text-secondary hover:bg-card hover:text-ink"
          >
            <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
              <path d="M15 6l-6 6 6 6" />
            </svg>
          </Link>
          <h1 className="font-display text-xl sm:text-2xl text-ink leading-tight">
            Post states
          </h1>
          <button
            type="button"
            aria-label="More"
            className="h-10 w-10 inline-flex items-center justify-center rounded-full text-secondary hover:bg-card hover:text-ink"
          >
            <svg viewBox="0 0 24 24" className="h-5 w-5" fill="currentColor">
              <circle cx="5" cy="12" r="1.6" />
              <circle cx="12" cy="12" r="1.6" />
              <circle cx="19" cy="12" r="1.6" />
            </svg>
          </button>
        </header>

        <p className="text-sm text-secondary mb-5">
          Reference layouts for empty, loading, error, permission, offline,
          pending, and rejected post states.
        </p>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-3 sm:gap-4">
          {/* Empty */}
          <StateCard
            icon={
              <svg viewBox="0 0 64 64" className="h-12 w-12 text-stamp" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round">
                <path d="M14 50c4-8 6-12 10-16M22 50c4-12 6-18 12-22M30 50c2-6 6-10 10-12" />
                <path d="M44 16v6c0 4 2 7 5 9-3 1-5 4-5 8s2 7 5 9c-3 0-5 2-5 4M44 16h-2c-2 0-4 2-4 4v3M44 16c2 0 4-2 4-4" />
              </svg>
            }
            title="Empty"
            description={
              <>
                Share a moment from your trip. <br />
                Add a photo, write a note, send it out.
              </>
            }
            action={<ChevronRight />}
          />

          {/* Loading */}
          <StateCard
            icon={
              <div className="h-12 w-12 rounded-full border-2 border-stamp border-t-ember animate-spin" />
            }
            title="Loading"
            description="Preparing your postcard..."
            action={<ChevronRight />}
          />

          {/* Error */}
          <StateCard
            icon={
              <svg viewBox="0 0 64 64" className="h-12 w-12 text-ember" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                <path d="M32 8L4 56h56L32 8z" />
                <path d="M32 24v14" />
                <circle cx="32" cy="46" r="2" fill="currentColor" />
              </svg>
            }
            title="Error"
            description={
              <>
                Something went wrong. <br />
                Tap to try again.
              </>
            }
            action={
              <button
                type="button"
                className="rounded-md border border-hairline bg-paper px-3.5 py-1.5 text-sm font-medium text-ember hover:bg-card/60"
              >
                Retry
              </button>
            }
          />

          {/* Permission */}
          <StateCard
            icon={
              <svg viewBox="0 0 64 64" className="h-12 w-12 text-secondary" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <rect x="14" y="28" width="36" height="26" rx="3" />
                <path d="M22 28v-8a10 10 0 0120 0v8" />
              </svg>
            }
            title="Permission denied"
            description={
              <>
                You don&apos;t have permission to post here. <br />
                This trip is invite-only.
              </>
            }
          />

          {/* Offline */}
          <StateCard
            icon={
              <svg viewBox="0 0 64 64" className="h-12 w-12 text-secondary" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M16 38a10 10 0 0110-10 14 14 0 0125 4 8 8 0 011 16H22a10 10 0 01-6-10z" />
                <path d="M28 36l8 8M36 36l-8 8" />
              </svg>
            }
            title="Offline"
            description={
              <>
                You&apos;re offline. <br />
                We&apos;ll send your postcard when you&apos;re back online.
              </>
            }
          />

          {/* Pending review — airmail */}
          <StateCard
            variant="airmail"
            icon={
              <PaperPlaneIcon className="h-10 w-10 text-ember" />
            }
            title="Pending review"
            description={
              <>
                <span className="text-ink">your postcard is in the mail</span>
                <br />
                We&apos;ll review it shortly.
              </>
            }
            action={<ChevronRight />}
          />

          {/* Rejected */}
          <div className="rounded-xl border border-error/30 bg-paper relative overflow-hidden shadow-[0_4px_16px_-12px_rgba(184,54,46,0.3)] lg:col-span-2">
            <div className="px-4 sm:px-5 py-4">
              <div className="flex items-start gap-4">
                <span className="h-12 w-12 sm:h-14 sm:w-14 shrink-0 inline-flex items-center justify-center">
                  <svg viewBox="0 0 64 64" className="h-12 w-12 text-error" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M32 4l4 4 6-2 2 6 6 2-2 6 4 4-4 4 2 6-6 2-2 6-6-2-4 4-4-4-6 2-2-6-6-2 2-6-4-4 4-4-2-6 6-2 2-6 6 2z" />
                    <path d="M24 24l16 16M40 24L24 40" strokeWidth="2.5" />
                  </svg>
                </span>
                <div className="min-w-0 flex-1">
                  <p className="font-display text-lg text-error leading-tight">
                    Rejected
                  </p>
                  <p className="text-sm text-secondary mt-0.5">
                    returned to sender
                  </p>
                  <p className="text-sm text-body mt-2">
                    Reason:{" "}
                    <kbd className="inline-flex items-center justify-center rounded bg-card px-1.5 py-0.5 font-mono text-xs">
                      2
                    </kbd>{" "}
                    Inappropriate content
                  </p>
                  <button
                    type="button"
                    className="mt-3 text-sm font-medium text-ember hover:underline"
                  >
                    Appeal decision →
                  </button>
                </div>

                {/* Returned-to-sender stamp */}
                <div
                  className="hidden sm:flex shrink-0 items-center justify-center rounded-sm border-2 border-error/70 px-2.5 py-1.5 -rotate-12 bg-paper"
                  aria-hidden="true"
                >
                  <p className="font-display text-[10px] uppercase leading-[1.05] tracking-wider text-error/90 text-center">
                    Returned
                    <br />
                    to sender
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </AppShell>
  )
}
