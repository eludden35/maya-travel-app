import "server-only";

import { api } from "@/convex/_generated/api";
import { readQuery, runMutation } from "@/lib/convex/server";
import type { Notification, NotificationCategory } from "@/lib/notification-copy";

/** In-app alerts, backed by convex/notifications.ts. */

export async function listNotifications(category?: NotificationCategory): Promise<Notification[]> {
  return await readQuery(api.notifications.list, { category }, "listNotifications");
}

export type UnreadCounts = { notifications: number; messages: number };

export async function getUnreadCounts(): Promise<UnreadCounts> {
  return await readQuery(api.notifications.unread, {}, "getUnreadCounts");
}

/** Everything up to `before` (epoch ms) has been seen. */
export async function markNotificationsRead(before: number): Promise<void> {
  await runMutation(api.notifications.markRead, { before }, "markNotificationsRead");
}
