"use client"

import Link from "next/link"
import { use, useState } from "react"
import { AppShell } from "@/components/jettison/app-shell"
import { tripsBySlug, trips } from "@/lib/jettison-data"
import { cn } from "@/lib/utils"

export default function AddExpensePage({
  params,
}: {
  params: Promise<{ slug: string }>
}) {
  const { slug } = use(params)
  const trip = tripsBySlug[slug] ?? trips[1]

  const [title, setTitle] = useState("Beach house groceries")
  const [amount, setAmount] = useState("128.64")
  const [paidBy, setPaidBy] = useState(trip.members[0].id)
  const [splitWith, setSplitWith] = useState<Set<string>>(
    new Set(trip.members.map((m) => m.id)),
  )

  const totalNum = Number(amount) || 0
  const amountValid = totalNum > 0
  const titleValid = title.trim().length > 0
  const valid = amountValid && titleValid && splitWith.size > 0

  const toggleMember = (id: string) =>
    setSplitWith((prev) => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })

  return (
    <AppShell unreadCount={3} mobileExtras={null}>
      <div className="max-w-2xl mx-auto pb-32">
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
            Add expense
          </h1>
          <Link
            href={`/trips/${trip.slug}`}
            className="text-sm text-secondary hover:text-ink min-w-[44px] text-right"
          >
            Cancel
          </Link>
        </header>

        {/* Receipt-style form card */}
        <form
          className="rounded-xl border border-hairline bg-paper p-5 sm:p-7"
          onSubmit={(e) => e.preventDefault()}
        >
          <p className="text-sm text-secondary mb-6 leading-relaxed">
            Add what was spent, by whom, and how it should be split.
          </p>

          {/* Title */}
          <div className="mb-5">
            <label
              htmlFor="exp-title"
              className="block text-sm font-medium text-ink mb-1.5"
            >
              Expense title
            </label>
            <input
              id="exp-title"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              type="text"
              className="w-full rounded-lg border border-hairline bg-paper px-3.5 py-3 text-[16px] text-ink focus:outline-none focus:ring-2 focus:ring-ember focus:border-ember"
            />
            <p className="text-xs text-secondary mt-1.5">
              Be clear and specific so everyone remembers.
            </p>
          </div>

          {/* Amount */}
          <div className="mb-5">
            <label
              htmlFor="exp-amount"
              className="block text-sm font-medium text-ink mb-1.5"
            >
              Amount
            </label>
            <div className="relative">
              <span className="absolute left-4 top-1/2 -translate-y-1/2 text-ember font-display text-lg">
                $
              </span>
              <input
                id="exp-amount"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                inputMode="decimal"
                placeholder="0.00"
                className="w-full rounded-lg border border-hairline bg-paper pl-9 pr-3.5 py-3 text-[16px] text-ink tabular-nums focus:outline-none focus:ring-2 focus:ring-ember focus:border-ember"
              />
            </div>
            <p className="text-xs text-secondary mt-1.5">
              Enter the total amount of the expense.
            </p>
          </div>

          {/* Paid by */}
          <div className="mb-6">
            <label
              htmlFor="exp-paidby"
              className="block text-sm font-medium text-ink mb-1.5"
            >
              Paid by
            </label>
            <div className="relative">
              <select
                id="exp-paidby"
                value={paidBy}
                onChange={(e) => setPaidBy(e.target.value)}
                className="w-full appearance-none rounded-lg border border-hairline bg-paper pl-12 pr-10 py-3 text-[16px] text-ink focus:outline-none focus:ring-2 focus:ring-ember focus:border-ember"
              >
                {trip.members.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.name}
                  </option>
                ))}
              </select>
              <img
                src={
                  trip.members.find((m) => m.id === paidBy)?.avatar ||
                  "/placeholder.svg"
                }
                alt=""
                className="absolute left-2 top-1/2 -translate-y-1/2 h-7 w-7 rounded-full object-cover"
              />
              <svg
                viewBox="0 0 24 24"
                aria-hidden="true"
                className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 h-4 w-4 text-secondary"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.8"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d="M6 9l6 6 6-6" />
              </svg>
            </div>
            <p className="text-xs text-secondary mt-1.5">
              Who paid for this expense?
            </p>
          </div>

          {/* Split between */}
          <div className="mb-5">
            <div className="flex items-center justify-between mb-3">
              <span className="text-sm font-medium text-ink">
                Split between members
              </span>
              <span className="rounded-full bg-card text-secondary text-xs px-3 py-1">
                Equal split
              </span>
            </div>
            <ul className="grid grid-cols-3 sm:grid-cols-6 gap-3">
              {trip.members.map((m) => {
                const checked = splitWith.has(m.id)
                const isPayer = m.id === paidBy
                return (
                  <li key={m.id}>
                    <button
                      type="button"
                      onClick={() => toggleMember(m.id)}
                      aria-pressed={checked}
                      className="group flex w-full flex-col items-center gap-1.5"
                    >
                      <div className="relative">
                        <img
                          src={m.avatar || "/placeholder.svg"}
                          alt=""
                          className={cn(
                            "h-12 w-12 sm:h-14 sm:w-14 rounded-full object-cover ring-2 transition-all",
                            checked
                              ? "ring-ember"
                              : "ring-hairline opacity-60 group-hover:opacity-100",
                          )}
                        />
                      </div>
                      <p className="text-xs text-ink leading-tight text-center truncate max-w-full">
                        {m.name.split(" ")[0]}
                      </p>
                      {isPayer ? (
                        <p className="text-[10px] uppercase tracking-wider text-secondary -mt-1">
                          (paid)
                        </p>
                      ) : null}
                      <span
                        className={cn(
                          "h-5 w-5 inline-flex items-center justify-center rounded-full transition-colors",
                          checked
                            ? "bg-ember text-paper"
                            : "bg-card text-secondary",
                        )}
                      >
                        {checked ? (
                          <svg viewBox="0 0 24 24" className="h-3 w-3" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
                            <path d="M5 12l5 5L20 7" />
                          </svg>
                        ) : (
                          <svg viewBox="0 0 24 24" className="h-3 w-3" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round">
                            <path d="M12 5v14M5 12h14" />
                          </svg>
                        )}
                      </span>
                    </button>
                  </li>
                )
              })}
            </ul>
          </div>

          {/* Customize split */}
          <button
            type="button"
            className="mb-3 inline-flex w-full items-center justify-center gap-2 rounded-lg border border-hairline bg-paper py-3 text-sm font-medium text-ember hover:bg-card/60"
          >
            <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
              <path d="M3 6h18M3 12h12M3 18h6" />
              <circle cx="20" cy="12" r="2" fill="currentColor" />
              <circle cx="14" cy="18" r="2" fill="currentColor" />
            </svg>
            Customize split
          </button>
          <p className="text-xs text-secondary text-center mb-4">
            Choose specific amounts or percentages.
          </p>

          {/* Validation */}
          {!amountValid ? (
            <div className="flex items-center gap-2 text-sm text-error">
              <svg viewBox="0 0 24 24" className="h-4 w-4 shrink-0" fill="currentColor">
                <circle cx="12" cy="12" r="10" />
                <path
                  d="M12 7v6M12 16h0"
                  stroke="white"
                  strokeWidth="2"
                  strokeLinecap="round"
                />
              </svg>
              Please enter an amount.
            </div>
          ) : null}
        </form>

        {/* Sticky CTA — fixed above mobile tab bar, inline on desktop */}
        <div className="fixed lg:static left-0 right-0 bottom-[calc(64px+env(safe-area-inset-bottom))] lg:bottom-auto z-30 px-4 lg:px-0 pb-3 lg:pb-0 lg:mt-5">
          <div className="max-w-2xl mx-auto">
            <button
              type="button"
              disabled={!valid}
              className={cn(
                "w-full inline-flex items-center justify-between gap-3 rounded-xl px-5 sm:px-6 py-4 text-paper transition-colors shadow-[0_8px_24px_-8px_rgba(217,83,30,0.55)]",
                valid
                  ? "bg-ember hover:bg-ember/90"
                  : "bg-ember/50 cursor-not-allowed",
              )}
            >
              <span className="font-display text-lg">Add expense</span>
              <span className="inline-flex items-center gap-2 font-display text-lg tabular-nums">
                ${totalNum.toFixed(2)}
                <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M5 12h14M13 6l6 6-6 6" />
                </svg>
              </span>
            </button>
          </div>
        </div>
      </div>
    </AppShell>
  )
}
