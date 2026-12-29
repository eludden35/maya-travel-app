"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"
import { cn } from "@/lib/utils"
import { PennantIcon } from "./icons"
import { useCreateFlow } from "./create-flow"

type Tab = {
  href: string
  label: string
  match: (pathname: string) => boolean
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
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
  >
    <path d="M12 5v14M5 12h14" />
  </svg>
)

const tabs: Tab[] = [
  {
    href: "/",
    label: "Feed",
    match: (p) => p === "/",
    icon: HomeIcon,
  },
  {
    href: "/explore",
    label: "Explore",
    match: (p) => p.startsWith("/explore"),
    icon: ExploreIcon,
  },
  {
    href: "/notifications",
    label: "Alerts",
    match: (p) => p.startsWith("/notifications"),
    icon: PennantIcon,
  },
  {
    href: "/profile/mayakim",
    label: "Profile",
    match: (p) => p.startsWith("/profile"),
    icon: ProfileIcon,
  },
]

type Props = {
  unreadCount?: number
}

// Bottom tab bar — primary mobile navigation. Hidden on lg+ where the side
// nav rail takes over. The center "+" floats above the bar so the New Trip
// CTA stays first-class without crowding the four content tabs.
export function MobileTabBar({ unreadCount = 0 }: Props) {
  const pathname = usePathname()
  const { openMenu } = useCreateFlow()

  const left = tabs.slice(0, 2)
  const right = tabs.slice(2)

  return (
    <>
      {/* Spacer so page content isn't hidden behind the fixed bar */}
      <div
        aria-hidden="true"
        className="lg:hidden h-[calc(64px+env(safe-area-inset-bottom))]"
      />

      <nav
        aria-label="Primary"
        className="lg:hidden fixed bottom-0 left-0 right-0 z-40 border-t border-hairline bg-paper/95 backdrop-blur supports-[backdrop-filter]:bg-paper/85"
        style={{ paddingBottom: "env(safe-area-inset-bottom)" }}
      >
        <ul className="relative grid grid-cols-5 h-16">
          {left.map((tab) => (
            <TabLink
              key={tab.href}
              tab={tab}
              active={tab.match(pathname)}
            />
          ))}

          {/* Center FAB — opens the Create menu */}
          <li className="relative">
            <button
              type="button"
              onClick={openMenu}
              aria-label="Create"
              aria-haspopup="menu"
              className="absolute left-1/2 -translate-x-1/2 -top-5 h-14 w-14 inline-flex items-center justify-center rounded-full bg-ember text-paper shadow-[0_8px_18px_-6px_rgba(217,83,30,0.55)] active:scale-95 transition-transform"
            >
              <PlusIcon className="h-6 w-6" />
            </button>
          </li>

          {right.map((tab) => (
            <TabLink
              key={tab.href}
              tab={tab}
              active={tab.match(pathname)}
              badge={
                tab.href === "/notifications" && unreadCount > 0
                  ? unreadCount
                  : undefined
              }
            />
          ))}
        </ul>
      </nav>
    </>
  )
}

function TabLink({
  tab,
  active,
  badge,
}: {
  tab: Tab
  active: boolean
  badge?: number
}) {
  const Icon = tab.icon
  return (
    <li>
      <Link
        href={tab.href}
        aria-current={active ? "page" : undefined}
        className={cn(
          "relative flex h-full w-full flex-col items-center justify-center gap-1 text-[11px] font-medium",
          active ? "text-ember" : "text-secondary",
        )}
      >
        <span className="relative inline-flex">
          <Icon className="h-6 w-6" />
          {badge ? (
            <span className="absolute -top-1 -right-2 min-w-4 h-4 px-1 inline-flex items-center justify-center rounded-full bg-ember text-paper text-[10px] font-medium">
              {badge}
            </span>
          ) : null}
        </span>
        <span>{tab.label}</span>
      </Link>
    </li>
  )
}
