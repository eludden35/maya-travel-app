import Link from "next/link"
import { notFound } from "next/navigation"
import { AppShell } from "@/components/jettison/app-shell"
import { CardIcon, ShieldIcon } from "@/components/jettison/icons"
import {
  palmSpringsDebts,
  palmSpringsExpenses,
  tripsBySlug,
} from "@/lib/jettison-data"

type Params = Promise<{ slug: string }>

// Trip Detail — Money tab. Members-only by hard rule.
// Reuses motif #1 (oversized money numerals) as the protagonist.
export default async function TripDetailPage({ params }: { params: Params }) {
  const { slug } = await params
  const trip = tripsBySlug[slug]
  if (!trip) notFound()

  // Demo numbers — match screenshot exactly.
  const youOweDisplay = 184.5
  const tripTotalDisplay = 1107.0

  return (
    <AppShell unreadCount={3} mobileExtras={null}>
      <div className="max-w-3xl xl:max-w-4xl 2xl:max-w-5xl mx-auto">
        {/* Breadcrumb */}
        <Link
          href="/trips"
          className="inline-flex items-center gap-1 text-sm text-secondary hover:text-ink mb-3 min-h-11 -ml-1 px-1"
        >
          <svg
            viewBox="0 0 24 24"
            className="h-4 w-4"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <path d="M15 6l-6 6 6 6" />
          </svg>
          All trips
        </Link>

        {/* Trip title */}
        <header className="flex items-start justify-between gap-3 mb-1">
          <h1 className="font-display text-[28px] sm:text-3xl md:text-4xl text-ink leading-tight text-balance">
            {trip.name}
          </h1>
          <button
            type="button"
            aria-label="Trip menu"
            className="h-11 w-11 shrink-0 inline-flex items-center justify-center rounded-full hover:bg-card text-secondary"
          >
            <svg
              viewBox="0 0 24 24"
              className="h-5 w-5"
              fill="currentColor"
              aria-hidden="true"
            >
              <circle cx="5" cy="12" r="1.6" />
              <circle cx="12" cy="12" r="1.6" />
              <circle cx="19" cy="12" r="1.6" />
            </svg>
          </button>
        </header>
        <p className="text-sm text-secondary mb-5">
          {trip.dateRange} · {trip.destination} · {trip.memberCount} members
        </p>

        {/* Tab strip — horizontally scrollable on mobile */}
        <nav
          aria-label="Trip sections"
          className="border-b border-hairline mb-6"
        >
          <ul className="flex items-center gap-5 sm:gap-6 overflow-x-auto -mx-4 px-4 sm:mx-0 sm:px-0 no-scrollbar">
            <TripTab href="#" label="Itinerary" />
            <TripTab href="#" label="Posts" />
            <TripTab href="#" label="Money" active />
            <TripTab href="#" label="Members" />
          </ul>
        </nav>

        {/* Money mode — oversized numerals card */}
        <section
          aria-labelledby="you-owe"
          className="rounded-xl border border-hairline bg-paper p-6 sm:p-8 text-center mb-5"
        >
          <p
            id="you-owe"
            className="text-xs sm:text-sm uppercase tracking-widest text-secondary"
          >
            You owe
          </p>
          <p className="mt-3 font-display text-ink leading-none tabular-nums flex items-start justify-center">
            <span className="text-3xl sm:text-5xl md:text-6xl text-ember mt-2 mr-0.5 sm:mr-1">
              $
            </span>
            <span className="text-6xl sm:text-7xl md:text-8xl">
              {Math.floor(youOweDisplay)}
            </span>
            <span className="text-3xl sm:text-5xl md:text-6xl mt-2">
              .{youOweDisplay.toFixed(2).split(".")[1]}
            </span>
          </p>
          <p className="mt-3 text-sm text-secondary">
            Your share of{" "}
            <span className="font-medium text-ink">
              ${tripTotalDisplay.toFixed(2)}
            </span>{" "}
            total
          </p>
        </section>

        {/* Expenses */}
        <section
          aria-labelledby="expenses"
          className="rounded-xl border border-hairline bg-paper p-4 sm:p-5 mb-5"
        >
          <header className="flex items-end justify-between mb-3 px-1">
            <h2 id="expenses" className="text-sm font-medium text-ink">
              Expenses
            </h2>
            <div className="hidden sm:flex items-center gap-8 text-xs uppercase tracking-wider text-secondary">
              <span>Total</span>
              <span>Each share</span>
            </div>
          </header>

          <ul className="divide-y divide-hairline">
            {palmSpringsExpenses.slice(0, 3).map((e) => (
              <li
                key={e.id}
                className="flex items-center gap-3 sm:gap-4 py-3"
              >
                <ExpenseIcon kind={e.icon} />
                <div className="min-w-0 flex-1">
                  <p className="text-ink font-medium truncate">{e.label}</p>
                  <p className="text-xs text-secondary truncate">
                    {e.date} · Paid by {e.paidBy.name.split(" ")[0]}
                  </p>
                </div>

                {/* Mobile: stacked share + total */}
                <div className="sm:hidden text-right shrink-0">
                  <p className="text-sm font-mono tabular-nums text-ink">
                    ${e.share.toFixed(2)}
                  </p>
                  <p className="text-[11px] text-secondary">
                    of ${e.total.toFixed(2)}
                  </p>
                </div>

                {/* Desktop: two columns */}
                <p className="hidden sm:block text-sm font-mono tabular-nums text-ink w-20 text-right">
                  ${e.total.toFixed(2)}
                </p>
                <p className="hidden sm:block text-sm font-mono tabular-nums text-ink w-20 text-right">
                  ${e.share.toFixed(2)}
                </p>
              </li>
            ))}
          </ul>

          <div className="mt-2 grid grid-cols-2 border-t border-hairline">
            <button
              type="button"
              className="flex items-center justify-center gap-1.5 pt-3 text-sm text-secondary hover:text-ink min-h-11"
            >
              <span>View all</span>
            </button>
            <Link
              href={`/trips/${trip.slug}/expenses/new`}
              className="flex items-center justify-center gap-1.5 pt-3 text-sm font-medium text-ember hover:underline min-h-11 border-l border-hairline"
            >
              <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
                <path d="M12 5v14M5 12h14" />
              </svg>
              Add expense
            </Link>
          </div>
        </section>

        {/* Who hasn't paid */}
        <section
          aria-labelledby="who-hasnt-paid"
          className="rounded-xl border border-hairline bg-paper p-4 sm:p-5 mb-6"
        >
          <header className="flex items-center justify-between mb-3">
            <h2
              id="who-hasnt-paid"
              className="text-sm font-medium text-ink"
            >
              Who hasn&apos;t paid
            </h2>
            <span className="text-xs text-secondary">
              {palmSpringsDebts.length} of {trip.memberCount}
            </span>
          </header>

          <ul className="flex flex-col gap-3">
            {palmSpringsDebts.map((d) => (
              <li
                key={d.member.id}
                className="flex items-center gap-3"
              >
                <img
                  src={d.member.avatar || "/placeholder.svg"}
                  alt=""
                  className="h-10 w-10 rounded-full object-cover shrink-0"
                />
                <div className="min-w-0 flex-1">
                  <p className="text-ink font-medium truncate">{d.member.name}</p>
                  <p className="text-xs text-secondary truncate">
                    Last reminder {d.lastReminder}
                  </p>
                </div>
                <div className="text-right shrink-0">
                  <p className="font-mono tabular-nums text-ember">
                    ${d.amount.toFixed(2)}
                  </p>
                  <p
                    className={
                      d.status === "overdue"
                        ? "text-xs text-error"
                        : "text-xs text-warning"
                    }
                  >
                    {d.status === "overdue" ? "Overdue" : "Due soon"}
                  </p>
                </div>
              </li>
            ))}
          </ul>

          <Link
            href="#"
            className="mt-4 flex items-center justify-between border-t border-hairline pt-3 text-sm text-ember hover:underline min-h-11"
          >
            <span>View all members</span>
            <svg
              viewBox="0 0 24 24"
              className="h-4 w-4"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.8"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <path d="M9 6l6 6-6 6" />
            </svg>
          </Link>
        </section>

        {/* Anchored bottom action — Pay my share.
            Sticky above the mobile tab bar, plain block on desktop. */}
        <div className="sticky bottom-[calc(64px+env(safe-area-inset-bottom)+0.5rem)] lg:bottom-4 z-20">
          <Link
            href={`/trips/${trip.slug}/pay`}
            className="group w-full inline-flex items-center justify-between gap-3 rounded-xl bg-ember px-4 sm:px-6 py-4 text-paper hover:bg-ember/90 transition-colors shadow-[0_8px_24px_-8px_rgba(217,83,30,0.55)] min-h-14"
          >
            <span className="inline-flex items-center gap-2 sm:gap-3">
              <CardIcon className="h-5 w-5 shrink-0" />
              <span className="font-display text-lg sm:text-xl">
                Pay my share
              </span>
            </span>
            <span className="font-display text-lg sm:text-xl tabular-nums">
              ${youOweDisplay.toFixed(2)} →
            </span>
          </Link>

          <p className="mt-3 inline-flex items-start gap-2 text-xs text-secondary px-1">
            <ShieldIcon className="h-4 w-4 text-success shrink-0 mt-px" />
            <span>
              Secure payments. Only trip members see amounts.
            </span>
          </p>
        </div>
      </div>
    </AppShell>
  )
}

function TripTab({
  href,
  label,
  active,
}: {
  href: string
  label: string
  active?: boolean
}) {
  return (
    <li className="shrink-0">
      <Link
        href={href}
        aria-current={active ? "page" : undefined}
        className={
          active
            ? "inline-block py-3 -mb-px border-b-2 border-ember text-ink font-medium whitespace-nowrap"
            : "inline-block py-3 -mb-px border-b-2 border-transparent text-secondary hover:text-ink whitespace-nowrap"
        }
      >
        {label}
      </Link>
    </li>
  )
}

function ExpenseIcon({ kind }: { kind: "basket" | "van" | "towel" | "fuel" | "fork" }) {
  const stroke = "currentColor"
  return (
    <span className="h-10 w-10 inline-flex items-center justify-center rounded-md bg-card text-ink shrink-0">
      {kind === "basket" ? (
        <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke={stroke} strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
          <path d="M3 8h18l-2 11a2 2 0 01-2 2H7a2 2 0 01-2-2L3 8z" />
          <path d="M8 8L10 4M16 8L14 4M8 12v5M12 12v5M16 12v5" />
        </svg>
      ) : kind === "van" ? (
        <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke={stroke} strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
          <path d="M3 16V8h12l4 5v3" />
          <circle cx="7" cy="17" r="2" />
          <circle cx="17" cy="17" r="2" />
          <path d="M5 17h-2M9 17h6M19 17h2" />
        </svg>
      ) : kind === "towel" ? (
        <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke={stroke} strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
          <rect x="4" y="4" width="16" height="16" rx="2" />
          <path d="M8 4v16M16 4v16" />
        </svg>
      ) : kind === "fuel" ? (
        <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke={stroke} strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
          <rect x="4" y="4" width="10" height="16" rx="1" />
          <path d="M14 9h3l2 2v8a1 1 0 01-2 0v-3h-3" />
        </svg>
      ) : (
        <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke={stroke} strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
          <path d="M5 3v8a3 3 0 003 3v7" />
          <path d="M11 3v8a3 3 0 01-3 3" />
          <path d="M16 3c2 2 2 6 0 8v10" />
        </svg>
      )}
    </span>
  )
}
