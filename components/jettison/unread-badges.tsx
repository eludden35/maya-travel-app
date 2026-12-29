"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";

import { AlertsIcon, MailIcon } from "@/components/jettison/icons";
import { usePolling } from "@/components/jettison/use-polling";

type Counts = { notifications: number; messages: number };

const LINK =
  "relative inline-flex h-11 w-11 items-center justify-center rounded-full text-secondary hover:bg-card hover:text-ink";

/** Other parts of the page call this when they've just read something. */
export function refreshUnread() {
  window.dispatchEvent(new Event("jettison:unread"));
}

/**
 * Messages and Notifications in the top bar. The counts load after the page,
 * so they never slow one down, then refresh every minute while it's visible.
 */
export function UnreadBadges() {
  const [counts, setCounts] = useState<Counts>({ notifications: 0, messages: 0 });
  const pathname = usePathname();
  const refresh = usePolling(async (signal) => {
    const response = await fetch("/api/unread", { signal });
    if (response.ok) setCounts((await response.json()) as Counts);
  }, 60_000);

  useEffect(() => {
    refresh();
  }, [pathname, refresh]);
  useEffect(() => {
    window.addEventListener("jettison:unread", refresh);
    return () => window.removeEventListener("jettison:unread", refresh);
  }, [refresh]);

  return (
    <>
      <Link href="/messages" aria-label={label("Messages", counts.messages)} className={LINK}>
        <MailIcon />
        <Count value={counts.messages} />
      </Link>
      <Link href="/notifications" aria-label={label("Notifications", counts.notifications)} className={LINK}>
        <AlertsIcon />
        <Count value={counts.notifications} />
      </Link>
    </>
  );
}

const label = (name: string, count: number) => (count > 0 ? `${name}, ${count} unread` : name);

function Count({ value }: { value: number }) {
  if (value === 0) return null;
  return (
    <span className="absolute top-1 right-0.5 inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-ember-deep px-1 text-xs font-medium text-paper">
      {value > 9 ? "9+" : value}
    </span>
  );
}
