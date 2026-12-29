"use client"

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react"
import { useRouter } from "next/navigation"
import { trips, type Trip } from "@/lib/jettison-data"
import { cn } from "@/lib/utils"

type Ctx = {
  openMenu: () => void
  closeMenu: () => void
  openChoose: () => void
  closeChoose: () => void
  isOpen: boolean
}

const CreateFlowContext = createContext<Ctx | null>(null)

export function useCreateFlow() {
  const ctx = useContext(CreateFlowContext)
  if (!ctx) throw new Error("useCreateFlow must be used inside CreateFlowProvider")
  return ctx
}

// Provider hosts the popover menu, the Choose-a-trip dialog, and exposes
// imperative open methods so any trigger (desktop nav rail, mobile tab bar)
// can reuse the same flow without prop-drilling.
export function CreateFlowProvider({ children }: { children: ReactNode }) {
  const [menuOpen, setMenuOpen] = useState(false)
  const [chooseOpen, setChooseOpen] = useState(false)

  const openMenu = useCallback(() => {
    setChooseOpen(false)
    setMenuOpen(true)
  }, [])
  const closeMenu = useCallback(() => setMenuOpen(false), [])
  const openChoose = useCallback(() => {
    setMenuOpen(false)
    setChooseOpen(true)
  }, [])
  const closeChoose = useCallback(() => setChooseOpen(false), [])

  // Esc closes either layer
  useEffect(() => {
    if (!menuOpen && !chooseOpen) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        if (chooseOpen) setChooseOpen(false)
        else if (menuOpen) setMenuOpen(false)
      }
    }
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  }, [menuOpen, chooseOpen])

  const value = useMemo<Ctx>(
    () => ({
      openMenu,
      closeMenu,
      openChoose,
      closeChoose,
      isOpen: menuOpen || chooseOpen,
    }),
    [openMenu, closeMenu, openChoose, closeChoose, menuOpen, chooseOpen],
  )

  return (
    <CreateFlowContext.Provider value={value}>
      {children}
      {menuOpen ? <CreateMenu onClose={closeMenu} onPostcard={openChoose} /> : null}
      {chooseOpen ? <ChooseTripDialog onClose={closeChoose} /> : null}
    </CreateFlowContext.Provider>
  )
}

/* ─────────────────────── Create menu (popover) ─────────────────────── */

function CreateMenu({
  onClose,
  onPostcard,
}: {
  onClose: () => void
  onPostcard: () => void
}) {
  const router = useRouter()

  return (
    <>
      {/* Click-outside backdrop. Transparent on desktop so the popover feels
          anchored; tinted on mobile to focus the menu like a sheet. */}
      <button
        type="button"
        aria-label="Close menu"
        onClick={onClose}
        className="fixed inset-0 z-40 bg-ink/30 lg:bg-transparent"
      />

      <div
        role="menu"
        aria-label="Create"
        className={cn(
          "fixed z-50 w-[300px] sm:w-[320px] rounded-xl border border-hairline bg-card shadow-xl p-2",
          // Mobile: float just above the centered FAB on the tab bar
          "bottom-[calc(64px+env(safe-area-inset-bottom)+12px)] left-1/2 -translate-x-1/2",
          // Desktop: anchor to lower-left near the nav rail "+" button
          "lg:left-4 lg:translate-x-0 lg:bottom-[120px] 2xl:left-5",
        )}
      >
        <p className="px-3 pt-2 pb-1 font-display text-base text-ink">Create</p>
        <ul className="flex flex-col">
          <MenuRow
            icon={<PostcardGlyph />}
            title="Write a postcard"
            sub="Share a moment from a trip"
            onSelect={onPostcard}
          />
          <MenuRow
            icon={<TreeGlyph />}
            title="Start a trip"
            sub="Plan and invite your crew"
            onSelect={() => {
              onClose()
              router.push("/trips")
            }}
          />
          <MenuRow
            icon={<ReceiptGlyph />}
            title="Split an expense"
            sub="Track what was spent"
            onSelect={() => {
              onClose()
              router.push("/trips/palm-springs-pool-house")
            }}
          />
        </ul>
      </div>
    </>
  )
}

function MenuRow({
  icon,
  title,
  sub,
  onSelect,
}: {
  icon: ReactNode
  title: string
  sub: string
  onSelect: () => void
}) {
  return (
    <li>
      <button
        type="button"
        role="menuitem"
        onClick={onSelect}
        className="flex w-full items-start gap-3 rounded-lg px-3 py-2.5 text-left hover:bg-paper transition-colors"
      >
        <span className="mt-0.5 inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-md border border-hairline bg-paper text-ink">
          {icon}
        </span>
        <span className="min-w-0 flex-1">
          <span className="block font-display text-[15px] text-ink leading-tight">
            {title}
          </span>
          <span className="block text-xs text-secondary mt-0.5">{sub}</span>
        </span>
      </button>
    </li>
  )
}

/* Tiny stamp-style glyphs */
function PostcardGlyph() {
  return (
    <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true">
      <rect x="3" y="5" width="18" height="14" rx="1.5" />
      <path d="M3 9h18" />
      <rect x="14.5" y="11.5" width="4" height="3" rx="0.5" />
      <path d="M5.5 13h6M5.5 16h4" strokeLinecap="round" />
    </svg>
  )
}
function TreeGlyph() {
  return (
    <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true">
      <path d="M12 3v18" strokeLinecap="round" />
      <path d="M8 7c-1 2-2 3-3 3 1 1 2 1 3 0M16 7c1 2 2 3 3 3-1 1-2 1-3 0M8 13c-1 2-2 3-3 3 1 1 2 1 3 0M16 13c1 2 2 3 3 3-1 1-2 1-3 0" />
    </svg>
  )
}
function ReceiptGlyph() {
  return (
    <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true">
      <path d="M6 3h12v18l-3-2-3 2-3-2-3 2z" />
      <path d="M9 8h6M9 12h6M9 16h4" strokeLinecap="round" />
    </svg>
  )
}

/* ─────────────────────── Choose-a-trip dialog ─────────────────────── */

function ChooseTripDialog({ onClose }: { onClose: () => void }) {
  const router = useRouter()
  const [query, setQuery] = useState("")
  const [selected, setSelected] = useState<Trip | null>(trips[0])

  const filtered = useMemo(() => {
    if (!query.trim()) return trips
    const q = query.toLowerCase()
    return trips.filter(
      (t) =>
        t.name.toLowerCase().includes(q) ||
        t.destination.toLowerCase().includes(q),
    )
  }, [query])

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="choose-trip-title"
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center"
    >
      <button
        type="button"
        aria-label="Close dialog"
        onClick={onClose}
        className="absolute inset-0 bg-ink/40"
      />

      <div className="relative w-full sm:max-w-xl lg:max-w-2xl xl:max-w-3xl mx-0 sm:mx-4 max-h-[92dvh] flex flex-col rounded-t-2xl sm:rounded-2xl border border-hairline bg-card shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="flex items-start justify-between gap-4 px-5 sm:px-6 pt-5 pb-3 border-b border-hairline">
          <div>
            <h2
              id="choose-trip-title"
              className="font-display text-xl sm:text-2xl text-ink leading-tight"
            >
              Write a postcard
            </h2>
            <p className="text-sm text-secondary mt-1">
              Choose where this postcard belongs.
            </p>
          </div>
          <button
            type="button"
            aria-label="Close"
            onClick={onClose}
            className="-m-2 inline-flex h-10 w-10 items-center justify-center rounded-full text-secondary hover:bg-paper hover:text-ink"
          >
            <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round">
              <path d="M6 6l12 12M18 6L6 18" />
            </svg>
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto px-5 sm:px-6 py-4">
          <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_220px]">
            {/* Left — search + trip list */}
            <div className="min-w-0">
              <div className="relative">
                <span className="absolute left-3 top-1/2 -translate-y-1/2 text-secondary">
                  <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true">
                    <circle cx="11" cy="11" r="7" />
                    <path d="M20 20l-3-3" strokeLinecap="round" />
                  </svg>
                </span>
                <input
                  type="search"
                  placeholder="Search trips…"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  className="w-full pl-9 pr-3 py-2.5 rounded-full bg-paper border border-hairline text-sm text-ink placeholder:text-secondary focus:outline-none focus:ring-2 focus:ring-ember"
                />
              </div>

              <ul className="mt-3 flex flex-col gap-3">
                {filtered.map((t) => {
                  const isSelected = selected?.id === t.id
                  return (
                    <li key={t.id}>
                      <button
                        type="button"
                        onClick={() => setSelected(t)}
                        aria-pressed={isSelected}
                        className={cn(
                          "group w-full flex items-center gap-3 sm:gap-4 rounded-xl border bg-paper p-2.5 sm:p-3 text-left transition-colors",
                          isSelected
                            ? "border-ember ring-2 ring-ember/30"
                            : "border-hairline hover:border-ink/20",
                        )}
                      >
                        {/* Stamp / cover */}
                        <div className="relative h-16 w-16 sm:h-20 sm:w-20 shrink-0 overflow-hidden rounded-md border border-hairline bg-card">
                          <img
                            src={t.cover || "/placeholder.svg"}
                            alt=""
                            className="h-full w-full object-cover"
                          />
                          <span className="absolute left-1 top-1 rounded bg-paper/90 px-1.5 py-0.5 text-[9px] font-mono uppercase tracking-wider text-ink leading-tight whitespace-pre-line">
                            {t.stamp.code}
                          </span>
                        </div>

                        {/* Trip meta */}
                        <div className="min-w-0 flex-1">
                          <p className="font-display text-base sm:text-lg text-ink leading-tight truncate">
                            {t.name}
                          </p>
                          <p className="text-xs text-secondary mt-0.5">
                            {t.dateRange}
                          </p>
                          <div className="mt-2 flex items-center gap-2">
                            <div className="flex -space-x-2">
                              {t.members.slice(0, 4).map((m) => (
                                <img
                                  key={m.id}
                                  src={m.avatar || "/placeholder.svg"}
                                  alt=""
                                  className="h-6 w-6 rounded-full border-2 border-paper object-cover"
                                />
                              ))}
                            </div>
                            <span className="text-xs text-secondary">
                              {t.memberCount} members
                            </span>
                          </div>
                        </div>

                        {/* Selection indicator */}
                        <span
                          aria-hidden="true"
                          className={cn(
                            "shrink-0 inline-flex h-6 w-6 items-center justify-center rounded-full border",
                            isSelected
                              ? "bg-ember border-ember text-paper"
                              : "border-hairline text-transparent",
                          )}
                        >
                          <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                            <path d="M5 12l4 4 10-10" />
                          </svg>
                        </span>
                      </button>
                    </li>
                  )
                })}

                {filtered.length === 0 ? (
                  <li className="py-8 text-center text-sm text-secondary">
                    No trips match “{query}”.
                  </li>
                ) : null}
              </ul>
            </div>

            {/* Right — hint card (desktop only) */}
            <aside className="hidden lg:flex flex-col rounded-xl border border-hairline bg-paper p-4">
              <p className="font-display text-base text-ink">Tag this to a moment later.</p>
              <p className="mt-1 text-xs text-secondary leading-relaxed">
                You can connect this postcard to a specific moment in the trip.
              </p>
              <div className="mt-3 relative h-32">
                <div className="absolute left-2 top-3 h-20 w-16 rotate-[-6deg] rounded border border-hairline bg-card shadow-sm" />
                <div className="absolute left-10 top-1 h-20 w-16 rotate-[4deg] rounded border border-hairline bg-card shadow-sm overflow-hidden">
                  <div className="h-full w-full bg-[linear-gradient(135deg,#eadcc4,#d6a874)]" />
                </div>
                <div className="absolute right-2 top-4 h-20 w-16 rotate-[10deg] rounded border border-hairline bg-card shadow-sm overflow-hidden">
                  <div className="h-full w-full bg-[linear-gradient(135deg,#cfa78a,#8a4f33)]" />
                </div>
                <div className="absolute right-3 bottom-1 h-16 w-16 rounded-full border border-dashed border-stamp/60 text-stamp text-[8px] uppercase tracking-widest flex items-center justify-center text-center">
                  <span>collect{"\n"}moments</span>
                </div>
              </div>
            </aside>
          </div>
        </div>

        {/* Footer */}
        <div className="flex items-center justify-end gap-3 px-5 sm:px-6 py-4 border-t border-hairline bg-paper">
          <button
            type="button"
            onClick={onClose}
            className="px-4 sm:px-5 py-2.5 rounded-md text-sm font-medium text-ink hover:bg-card border border-hairline"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={!selected}
            onClick={() => {
              if (!selected) return
              onClose()
              router.push(`/compose?trip=${encodeURIComponent(selected.slug)}`)
            }}
            className={cn(
              "px-5 sm:px-6 py-2.5 rounded-md text-sm font-medium transition-colors",
              selected
                ? "bg-ember text-paper hover:bg-ember/90"
                : "bg-ember/40 text-paper cursor-not-allowed",
            )}
          >
            Continue
          </button>
        </div>
      </div>
    </div>
  )
}
