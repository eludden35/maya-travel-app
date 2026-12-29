"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

import { CreateButton } from "@/components/jettison/create-flow";
import { PlusIcon } from "@/components/jettison/icons";
import { JtsnPostmark } from "@/components/jettison/jtsn-stamp";
import { navItems } from "@/components/jettison/nav-items";
import { cx } from "@/lib/cx";

/** Side navigation on wide screens. */
export function NavRail({ handle }: { handle: string }) {
  const pathname = usePathname();
  return (
    <div className="sticky top-0 hidden h-dvh w-[220px] shrink-0 flex-col px-4 py-6 lg:flex 2xl:w-[260px]">
      <Link href="/" className="mb-6 inline-flex min-h-11 items-center px-3 font-display text-2xl tracking-tight text-ink">
        Jettison
      </Link>
      <nav aria-label="Primary">
        <ul className="flex flex-col gap-1">
          {navItems(handle).map(({ href, label, icon: Icon, isCurrent }) => {
            const current = isCurrent(pathname);
            return (
              <li key={href}>
                <Link
                  href={href}
                  aria-current={current ? "page" : undefined}
                  className={cx(
                    "flex min-h-11 items-center gap-3 rounded-md px-3 text-sm transition-colors",
                    current ? "bg-ember-soft font-medium text-ink" : "text-body hover:bg-card",
                  )}
                >
                  <Icon className={cx("h-5 w-5", current ? "text-ember" : "text-secondary")} />
                  {label}
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>
      <div className="mt-auto flex flex-col gap-6 pt-6">
        <CreateButton className="flex min-h-11 w-full items-center gap-3 rounded-md bg-ember-deep px-3 text-sm font-medium text-paper transition-colors hover:bg-ember-deep/90">
          <span className="flex h-7 w-7 items-center justify-center rounded-full bg-paper/20">
            <PlusIcon className="h-4 w-4" />
          </span>
          Create
        </CreateButton>
        <JtsnPostmark size={56} className="-rotate-6 opacity-70" />
      </div>
    </div>
  );
}
