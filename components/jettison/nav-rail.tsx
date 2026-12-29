"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"
import { cn } from "@/lib/utils"
import { JtsnPostmark } from "./jtsn-stamp"
import { useCreateFlow } from "./create-flow"

type Item = {
  href: string
  label: string
  icon: (props: { className?: string }) => React.ReactNode
}

const HomeIcon = ({ className }: { className?: string }) => (
  <svg
    viewBox="0 0 24 24"
    aria-hidden="true"
    className={className}
    fill="none"
    stroke="currentColor"
    strokeWidth="1.6"
    strokeLinecap="round"
    strokeLinejoin="round"
  >
    <path d="M3 11l9-7 9 7" />
    <path d="M5 10v10h14V10" />
  </svg>
)

const ExploreIcon = ({ className }: { className?: string }) => (
  <svg
    viewBox="0 0 24 24"
    aria-hidden="true"
    className={className}
    fill="none"
    stroke="currentColor"
    strokeWidth="1.6"
    strokeLinecap="round"
    strokeLinejoin="round"
  >
    <circle cx="12" cy="12" r="9" />
    <path d="M15 9l-2 5-5 2 2-5z" fill="currentColor" stroke="none" />
  </svg>
)

const TripsIcon = ({ className }: { className?: string }) => (
  <svg
    viewBox="0 0 24 24"
    aria-hidden="true"
    className={className}
    fill="none"
    stroke="currentColor"
    strokeWidth="1.6"
    strokeLinecap="round"
    strokeLinejoin="round"
  >
    <rect x="3" y="6" width="18" height="14" rx="2" />
    <path d="M8 6V4h8v2" />
    <path d="M3 11h18" />
  </svg>
)

const ProfileIcon = ({ className }: { className?: string }) => (
  <svg
    viewBox="0 0 24 24"
    aria-hidden="true"
    className={className}
    fill="none"
    stroke="currentColor"
    strokeWidth="1.6"
    strokeLinecap="round"
    strokeLinejoin="round"
  >
    <circle cx="12" cy="8" r="4" />
    <path d="M4 21c1.5-4 5-6 8-6s6.5 2 8 6" />
  </svg>
)

const PlusIcon = ({ className }: { className?: string }) => (
  <svg
    viewBox="0 0 24 24"
    aria-hidden="true"
    className={className}
    fill="none"
    stroke="currentColor"
    strokeWidth="1.8"
    strokeLinecap="round"
    strokeLinejoin="round"
  >
    <path d="M12 5v14M5 12h14" />
  </svg>
)

const InviteIcon = ({ className }: { className?: string }) => (
  <svg
    viewBox="0 0 24 24"
    aria-hidden="true"
    className={className}
    fill="none"
    stroke="currentColor"
    strokeWidth="1.6"
    strokeLinecap="round"
    strokeLinejoin="round"
  >
    <circle cx="9" cy="9" r="3.5" />
    <path d="M2 20c1.2-3.2 4-5 7-5s5.8 1.8 7 5" />
    <path d="M17 8v6M14 11h6" />
  </svg>
)

const items: Item[] = [
  { href: "/", label: "Feed", icon: HomeIcon },
  { href: "/explore", label: "Explore", icon: ExploreIcon },
  { href: "/trips", label: "Trips", icon: TripsIcon },
  { href: "/profile/mayakim", label: "Profile", icon: ProfileIcon },
]

export function NavRail() {
  const pathname = usePathname()
  const { openMenu } = useCreateFlow()

  return (
    <aside
      aria-label="Primary"
      className="hidden lg:flex flex-col w-[220px] 2xl:w-[260px] shrink-0 px-4 2xl:px-5 py-6 sticky top-0 h-screen"
    >
      <Link
        href="/"
        className="px-2 mb-6 inline-flex items-baseline gap-1"
      >
        <span className="font-display text-2xl text-ink tracking-tight">
          Jettison
        </span>
      </Link>

      <nav className="flex flex-col gap-1">
        {items.map((item) => {
          const active =
            item.href === "/"
              ? pathname === "/"
              : pathname.startsWith(item.href)
          const Icon = item.icon
          return (
            <Link
              key={item.href}
              href={item.href}
              aria-current={active ? "page" : undefined}
              className={cn(
                "flex items-center gap-3 px-3 py-2.5 rounded-md text-sm transition-colors",
                active
                  ? "bg-ember-soft text-ink font-medium"
                  : "text-body hover:bg-card",
              )}
            >
              <Icon
                className={cn(
                  "h-5 w-5",
                  active ? "text-ember" : "text-secondary",
                )}
              />
              <span>{item.label}</span>
            </Link>
          )
        })}
      </nav>

      <div className="mt-auto flex flex-col gap-2 pt-6">
        <button
          type="button"
          onClick={openMenu}
          aria-haspopup="menu"
          aria-label="Create"
          className="flex items-center gap-3 px-3 py-2.5 rounded-md bg-ember text-paper text-sm font-medium hover:bg-ember/90 transition-colors w-full"
        >
          <span className="flex h-7 w-7 items-center justify-center rounded-full bg-paper/20">
            <PlusIcon className="h-4 w-4" />
          </span>
          <span>Create</span>
        </button>
        <button
          type="button"
          className="flex items-center gap-3 px-3 py-2.5 rounded-md text-sm text-body hover:bg-card transition-colors w-full"
        >
          <InviteIcon className="h-5 w-5 text-secondary" />
          <span>Invite friends</span>
        </button>

        <div className="mt-4 flex items-center gap-3 px-2">
          <JtsnPostmark size={44} className="opacity-70 -rotate-6" />
          <div>
            <p className="font-display text-base text-ink leading-none">
              Jettison
            </p>
            <p className="text-xs text-secondary">© 2026</p>
          </div>
        </div>
      </div>
    </aside>
  )
}
