"use server";

import { markNotificationsRead } from "@/lib/notifications";

/** The reader has seen everything up to `before` (epoch ms). */
export async function markNotificationsReadAction(before: number): Promise<void> {
  if (Number.isFinite(before)) await markNotificationsRead(before);
}
