import type { ReactNode } from "react";

import { CreateFlow } from "@/components/jettison/create-flow";
import { MobileTabBar } from "@/components/jettison/mobile-tab-bar";
import { NavRail } from "@/components/jettison/nav-rail";
import { TopBar } from "@/components/jettison/top-bar";
import type { ProfileRow } from "@/lib/profiles";

/**
 * The frame around every signed-in screen, from the v0 design: a side rail
 * and an optional right column on wide screens, a top bar everywhere, and a
 * bottom tab bar on phones and tablets.
 *
 * Navigation lists only screens that exist. Explore, alerts, messages and
 * search join it as their phases ship (the MVP build plan).
 */
export function AppShell({
  profile,
  children,
  aside,
}: {
  profile: ProfileRow;
  children: ReactNode;
  /** Side-column content. Below `xl` it follows the main column. */
  aside?: ReactNode;
}) {
  return (
    <CreateFlow>
      <div className="paper-grain flex-1 text-ink">
        <div className="mx-auto flex w-full max-w-[1760px]">
          <NavRail handle={profile.handle} />
          <div className="flex min-w-0 flex-1 flex-col">
            <TopBar profile={profile} />
            <div className="flex flex-1 flex-col xl:flex-row">
              <main className="min-w-0 flex-1 px-4 py-5 lg:px-6 lg:py-6 xl:px-8 xl:py-8">
                {children}
              </main>
              {aside ? (
                <aside
                  aria-label="More for you"
                  className="flex shrink-0 flex-col gap-4 px-4 pb-8 lg:px-6 xl:w-[320px] xl:border-l xl:border-hairline xl:px-5 xl:py-8 2xl:w-[380px]"
                >
                  {aside}
                </aside>
              ) : null}
            </div>
          </div>
        </div>
      </div>
      <MobileTabBar handle={profile.handle} />
    </CreateFlow>
  );
}
