import type { ReactNode } from "react"
import { NavRail } from "./nav-rail"
import { TopBar } from "./header"
import { MobileTabBar } from "./mobile-tab-bar"

type Props = {
  children: ReactNode
  /** Sidebar content shown on xl+ screens. */
  rightRail?: ReactNode
  /** Optional override for what to inline below main on mobile/tablet.
   *  Defaults to `rightRail` if omitted. Pass `null` to opt out. */
  mobileExtras?: ReactNode | null
  unreadCount?: number
}

// Three-column shell: nav rail | main | optional right rail (xl+).
// On mobile/tablet:
//   - nav rail is replaced by a fixed bottom MobileTabBar
//   - the right-rail content can be re-flowed below main via `mobileExtras`
//   - the topbar splits into brand row + dedicated search row
export function AppShell({
  children,
  rightRail,
  mobileExtras,
  unreadCount,
}: Props) {
  const inlineExtras =
    mobileExtras === undefined ? rightRail : mobileExtras

  return (
    <div className="paper-grain min-h-screen">
      <div className="mx-auto flex w-full max-w-[1760px] 2xl:max-w-[1920px]">
        <NavRail />

        <div className="flex-1 min-w-0 flex flex-col">
          <TopBar unreadCount={unreadCount} />

          <div className="flex-1 flex">
            <main className="flex-1 min-w-0 px-4 lg:px-6 xl:px-8 2xl:px-10 py-5 lg:py-6 xl:py-8">
              {children}

              {/* Mobile / tablet: surface right-rail content inline below main */}
              {inlineExtras ? (
                <section
                  aria-label="More for you"
                  className="xl:hidden mt-8 flex flex-col gap-4"
                >
                  {inlineExtras}
                </section>
              ) : null}
            </main>

            {rightRail ? (
              <aside
                aria-label="Secondary"
                className="hidden xl:block w-[320px] 2xl:w-[380px] shrink-0 px-4 xl:px-5 2xl:px-6 py-6 xl:py-8 border-l border-hairline"
              >
                {rightRail}
              </aside>
            ) : null}
          </div>
        </div>
      </div>

      <MobileTabBar unreadCount={unreadCount} />
    </div>
  )
}
