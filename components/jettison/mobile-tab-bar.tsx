"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

import { CreateButton } from "@/components/jettison/create-flow";
import { PlusIcon } from "@/components/jettison/icons";
import { navItems, type NavItem } from "@/components/jettison/nav-items";
import { cx } from "@/lib/cx";

/**
 * Bottom navigation on phones and tablets. `data-tab-bar` reserves its height
 * on the page (`--tab-bar` in globals.css).
 */
export function MobileTabBar({ handle }: { handle: string }) {
  const pathname = usePathname();
  const [home, explore, trips, profile] = navItems(handle) as [NavItem, NavItem, NavItem, NavItem];
  return (
    <nav
      data-tab-bar
      aria-label="Primary"
      className="fixed inset-x-0 bottom-0 z-30 border-t border-hairline bg-paper/95 pb-[env(safe-area-inset-bottom)] backdrop-blur-sm lg:hidden"
    >
      <ul className="mx-auto grid h-16 max-w-md grid-cols-5">
        <Tab item={home} current={home.isCurrent(pathname)} />
        <Tab item={explore} current={explore.isCurrent(pathname)} />
        <li>
          <CreateButton className="flex h-full w-full flex-col items-center justify-center gap-0.5 text-xs font-medium text-secondary">
            <span className="flex h-8 w-8 items-center justify-center rounded-full bg-ember-deep text-paper shadow-[0_6px_14px_-6px_rgb(217_83_30/0.55)]">
              <PlusIcon className="h-5 w-5" />
            </span>
            Create
          </CreateButton>
        </li>
        <Tab item={trips} current={trips.isCurrent(pathname)} />
        <Tab item={profile} current={profile.isCurrent(pathname)} />
      </ul>
    </nav>
  );
}

function Tab({ item: { href, label, icon: Icon }, current }: { item: NavItem; current: boolean }) {
  return (
    <li>
      <Link
        href={href}
        aria-current={current ? "page" : undefined}
        className={cx(
          "flex h-full w-full flex-col items-center justify-center gap-1 text-xs font-medium",
          current ? "text-ink" : "text-secondary",
        )}
      >
        <Icon className={cx("h-6 w-6", current && "text-ember")} />
        {label}
      </Link>
    </li>
  );
}
