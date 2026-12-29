"use client";

import { useEffect } from "react";

import { markNotificationsReadAction } from "@/app/_actions/notifications-actions";
import { refreshUnread } from "@/components/jettison/unread-badges";

/** The new ones stay highlighted until the next visit; the badge clears now. */
export function MarkRead({ before }: { before: number }) {
  useEffect(() => {
    void markNotificationsReadAction(before).then(refreshUnread, () => {});
  }, [before]);
  return null;
}
