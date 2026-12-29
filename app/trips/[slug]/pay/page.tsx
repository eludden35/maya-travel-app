"use client"

import Link from "next/link"
import { use, useState } from "react"
import { AppShell } from "@/components/jettison/app-shell"
import { tripsBySlug, trips, palmSpringsExpenses } from "@/lib/jettison-data"
import { CardIcon, ShieldIcon } from "@/components/jettison/icons"
import { cn } from "@/lib/utils"

export default function PayMyShare({
  params,
}: {
  params: Promise<{ slug: string }>
}) {
  const { slug } = use(params)
  const trip = tripsBySlug[slug] ?? trips[1]
  const [confirmed, setConfirmed] = useState(false)

  const youOwe = 92.25
  const tripShare = 184.5
  const expense = palmSpringsExpenses[0]
  const payee = expense.paidBy

  return (
    <AppShell unreadCount={3} mobileExtras={null}>
      <div className="max-w-xl mx-auto pb-32">
        {/* Top bar */}
        <header className="flex items-center justify-between gap-3 mb-5">
          <Link
            href={`/trips/${trip.slug}`}
            aria-label="Back"
            className="h-10 w-10 inline-flex items-center justify-center rounded-full text-secondary hover:bg-card hover:text-ink"
          >
            <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
              <path d="M15 6l-6 6 6 6" />
            </svg>
          </Link>
          <h1 className="font-display text-xl sm:text-2xl text-ink leading-tight">
            Pay my share
          </h1>
          <span className="w-10" aria-hidden="true" />
        </header>

        {/* Payee chip */}
        <div className="mb-5">
          <p className="text-xs uppercase tracking-[0.16em] text-secondary mb-2">
            To
          </p>
          <Link
            href={`/profile/${payee.handle}`}
            className="flex items-center gap-3 rounded-xl border border-hairline bg-paper px-4 py-3 hover:border-ember/40"
          >
            <img
              src={payee.avatar || "/placeholder.svg"}
              alt=""
              className="h-12 w-12 rounded-full object-cover"
            />
            <div className="min-w-0 flex-1">
              <p className="font-display text-lg text-ink leading-tight">
                {payee.name}
              </p>
              <p className="text-xs text-secondary">Paid on Apr 25</p>
            </div>
            <svg viewBox="0 0 24 24" className="h-5 w-5 text-secondary shrink-0" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
              <path d="M9 6l6 6-6 6" />
            </svg>
          </Link>
        </div>

        {/* Receipt — perforated edge */}
        <div className="relative mb-5">
          <div
            aria-hidden="true"
            className="absolute -top-2 left-0 right-0 h-3 bg-[length:14px_14px] bg-[radial-gradient(circle_at_7px_7px,_var(--color-paper)_4px,_transparent_4.5px)]"
            style={{ backgroundColor: "transparent" }}
          />
          <div className="rounded-xl border border-hairline bg-card/40 px-5 sm:px-7 py-7">
            <p className="text-center text-sm text-secondary mb-1">You owe</p>
            <p className="font-display text-ink leading-none tabular-nums flex items-start justify-center">
              <span className="text-3xl sm:text-4xl text-ember mt-2 mr-1">
                $
              </span>
              <span className="text-6xl sm:text-7xl">
                {Math.floor(youOwe)}
              </span>
              <span className="text-3xl sm:text-4xl mt-2">
                .{youOwe.toFixed(2).split(".")[1]}
              </span>
            </p>
            <p className="text-center text-xs text-secondary mt-2">
              Your share of ${tripShare.toFixed(2)} total
            </p>

            <div className="my-5 h-px bg-hairline" />

            <div className="flex items-center gap-3">
              <span className="h-9 w-9 inline-flex items-center justify-center rounded-md bg-paper ring-1 ring-hairline shrink-0">
                <svg viewBox="0 0 24 24" className="h-4 w-4 text-ember" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
                  <circle cx="9" cy="20" r="1.5" />
                  <circle cx="18" cy="20" r="1.5" />
                  <path d="M3 5h2l3 11h12l2-7H6" />
                </svg>
              </span>
              <div className="min-w-0 flex-1">
                <p className="text-sm text-ink truncate">{expense.label}</p>
                <p className="text-xs text-secondary truncate">
                  Apr 25 · Paid by {expense.paidBy.name.split(" ")[0]}
                </p>
              </div>
              <div className="text-right shrink-0">
                <p className="text-sm text-ink tabular-nums">
                  ${expense.total.toFixed(2)}
                </p>
                <p className="text-[11px] text-secondary">Total</p>
              </div>
            </div>
          </div>
        </div>

        {/* Status / success */}
        <div
          className={cn(
            "rounded-xl border px-4 py-4 mb-5 transition-colors",
            confirmed
              ? "border-success/40 bg-success/5"
              : "border-hairline bg-paper",
          )}
        >
          <div className="flex items-start gap-3">
            <span
              className={cn(
                "h-9 w-9 shrink-0 inline-flex items-center justify-center rounded-full",
                confirmed
                  ? "bg-success text-paper"
                  : "bg-card text-secondary",
              )}
            >
              {confirmed ? (
                <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M5 12l5 5L20 7" />
                </svg>
              ) : (
                <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
                  <circle cx="12" cy="12" r="9" />
                  <path d="M12 7v5l3 2" />
                </svg>
              )}
            </span>
            <div className="min-w-0 flex-1">
              <p className="font-display text-base text-ink">
                {confirmed ? "You're all set" : "Ready to settle up"}
              </p>
              <p className="text-sm text-secondary mt-0.5 leading-relaxed">
                {confirmed
                  ? `${payee.name.split(" ")[0]} will be notified once your payment is complete.`
                  : `Confirm to pay ${payee.name.split(" ")[0]} via Stripe. You'll receive a receipt by email.`}
              </p>
            </div>
          </div>
        </div>

        <p className="flex items-center justify-center gap-2 text-xs text-secondary mb-3">
          <ShieldIcon className="h-3.5 w-3.5" />
          Secure payments. Only trip members see amounts.
        </p>

        {/* Sticky CTA */}
        <div className="fixed lg:static left-0 right-0 bottom-[calc(64px+env(safe-area-inset-bottom))] lg:bottom-auto z-30 px-4 lg:px-0 pb-3 lg:pb-0">
          <div className="max-w-xl mx-auto">
            <button
              type="button"
              onClick={() => setConfirmed(true)}
              disabled={confirmed}
              className={cn(
                "w-full inline-flex items-center justify-between gap-3 rounded-xl px-5 sm:px-6 py-4 text-paper transition-colors shadow-[0_8px_24px_-8px_rgba(217,83,30,0.55)]",
                confirmed
                  ? "bg-success/70 cursor-default"
                  : "bg-ember hover:bg-ember/90",
              )}
            >
              <span className="inline-flex items-center gap-3">
                <span className="h-9 w-9 inline-flex items-center justify-center rounded-md bg-paper/15">
                  <CardIcon className="h-4 w-4" />
                </span>
                <span className="font-display text-lg">
                  {confirmed ? "Payment sent" : "Confirm payment"}
                </span>
              </span>
              {!confirmed ? (
                <span className="inline-flex items-center gap-2 font-display text-lg tabular-nums">
                  ${youOwe.toFixed(2)}
                  <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M5 12h14M13 6l6 6-6 6" />
                  </svg>
                </span>
              ) : null}
            </button>
            <p className="flex items-center justify-center gap-2 text-xs text-secondary mt-3">
              <svg viewBox="0 0 24 24" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
                <rect x="5" y="11" width="14" height="9" rx="2" />
                <path d="M8 11V8a4 4 0 018 0v3" />
              </svg>
              Protected by Stripe · Bank-level security
            </p>
          </div>
        </div>
      </div>
    </AppShell>
  )
}
