import type { Metadata } from "next";
import Link from "next/link";

import { MarkRead } from "@/app/notifications/mark-read";
import { AppShell } from "@/components/jettison/app-shell";
import { AlertsIcon } from "@/components/jettison/icons";
import { NotificationRow } from "@/components/jettison/notification-row";
import { StateCard } from "@/components/jettison/state-card";
import { cx } from "@/lib/cx";
import { listNotifications } from "@/lib/notifications";
import { requireProfileFor } from "@/lib/profiles";

export const metadata: Metadata = {
  title: "Notifications · Jettison",
};

const TABS = [
  { id: undefined, label: "All", empty: "Follows, comments, new trip-mates and shared expenses show up here." },
  { id: "social", label: "Social", empty: "Follows, reactions and comments show up here." },
  { id: "trips", label: "Trips", empty: "You'll hear when someone joins, or asks to, and when an organizer says yes to you." },
  { id: "money", label: "Money", empty: "New expenses, payments and reminders show up here. Amounts stay on the trip." },
] as const;

/** What happened, newest first (v0 design). Seeing the page marks it read. */
export default async function NotificationsPage({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string | string[] }>;
}) {
  const profile = await requireProfileFor("/notifications");
  const { tab: tabParam } = await searchParams;
  const tab = TABS.find(({ id }) => id !== undefined && id === tabParam) ?? TABS[0];
  const notifications = await listNotifications(tab.id);
  const [newest] = notifications;

  return (
    <AppShell profile={profile}>
      <div className="mx-auto flex max-w-2xl flex-col gap-4">
        <h1 className="font-display text-3xl text-ink">Notifications</h1>
        <nav aria-label="Kinds of notification" className="border-b border-hairline">
          <ul className="flex gap-6">
            {TABS.map(({ id, label }) => (
              <li key={label}>
                <Link
                  href={id ? `/notifications?tab=${id}` : "/notifications"}
                  aria-current={tab.label === label ? "page" : undefined}
                  className={cx(
                    "-mb-px inline-flex min-h-11 items-center border-b-2",
                    tab.label === label
                      ? "border-ember font-medium text-ink"
                      : "border-transparent text-secondary hover:text-ink",
                  )}
                >
                  {label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
        {notifications.length === 0 ? (
          <StateCard icon={<AlertsIcon className="h-8 w-8 text-secondary" />} title="Nothing yet.">
            {tab.empty}
          </StateCard>
        ) : (
          <ol className="flex flex-col gap-2">
            {notifications.map((notification) => (
              <li key={notification.id}>
                <NotificationRow notification={notification} />
              </li>
            ))}
          </ol>
        )}
        {/* Only "All" shows everything, so only it can say everything was seen. */}
        {tab.id === undefined && newest && notifications.some((n) => !n.read) ? (
          <MarkRead before={Date.parse(newest.updated_at)} />
        ) : null}
      </div>
    </AppShell>
  );
}
