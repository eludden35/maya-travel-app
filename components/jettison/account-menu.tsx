"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";

import { Avatar } from "@/components/jettison/avatar";
import { DownIcon } from "@/components/jettison/icons";

const ITEM =
  "flex min-h-11 w-full items-center rounded-md px-3 text-left text-sm text-ink hover:bg-card";

/**
 * Profile, settings and sign out. A <details> disclosure: it works before
 * hydration, and closes on Escape, on a tap outside and after navigating.
 */
export function AccountMenu({
  id,
  name,
  avatarUrl,
  handle,
  isModerator,
}: {
  id: string;
  name: string;
  avatarUrl: string | null;
  handle: string;
  isModerator: boolean;
}) {
  const ref = useRef<HTMLDetailsElement>(null);
  const pathname = usePathname();

  useEffect(() => {
    if (ref.current) ref.current.open = false;
  }, [pathname]);

  useEffect(() => {
    const onPointer = (event: PointerEvent) => {
      const menu = ref.current;
      if (menu?.open && !menu.contains(event.target as Node)) menu.open = false;
    };
    const onKey = (event: KeyboardEvent) => {
      const menu = ref.current;
      if (event.key === "Escape" && menu?.open) {
        menu.open = false;
        menu.querySelector("summary")?.focus();
      }
    };
    document.addEventListener("pointerdown", onPointer);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onPointer);
      document.removeEventListener("keydown", onKey);
    };
  }, []);

  return (
    <details ref={ref} className="relative">
      <summary
        aria-label="Your account"
        className="flex min-h-11 cursor-pointer list-none items-center gap-2 rounded-full bg-card py-1 pr-3 pl-1 hover:bg-card/70 [&::-webkit-details-marker]:hidden"
      >
        <Avatar id={id} name={name} src={avatarUrl} size="sm" className="ring-1 ring-hairline" />
        <DownIcon className="h-3.5 w-3.5 text-secondary" />
      </summary>
      <div className="absolute right-0 z-30 mt-2 w-64 rounded-xl border border-hairline bg-paper p-2 shadow-xl">
        <p className="px-3 pt-2 pb-3">
          <span className="block truncate font-display text-base leading-tight text-ink">{name}</span>
          <span className="block truncate text-xs text-secondary">@{handle}</span>
        </p>
        <Link href={`/profile/${handle}`} className={ITEM}>
          View your profile
        </Link>
        <Link href="/settings/profile" className={ITEM}>
          Edit your profile
        </Link>
        <Link href="/saved" className={ITEM}>
          Saved
        </Link>
        <Link href="/settings/account" className={ITEM}>
          Account
        </Link>
        {isModerator ? (
          <Link href="/admin/reports" className={ITEM}>
            Moderation
          </Link>
        ) : null}
        <form action="/auth/sign-out" method="post" className="mt-1 border-t border-hairline pt-1">
          <button type="submit" className={ITEM}>
            Sign out
          </button>
        </form>
      </div>
    </details>
  );
}
