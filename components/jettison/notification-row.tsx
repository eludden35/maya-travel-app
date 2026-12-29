import Link from "next/link";

import { PostTime } from "@/app/_components/post-time";
import { Avatar } from "@/components/jettison/avatar";
import { CardIcon, CommentIcon, JoinIcon, ShieldIcon, WowIcon } from "@/components/jettison/icons";
import { cx } from "@/lib/cx";
import { notificationHref, whatLine, whoLine, type Notification } from "@/lib/notification-copy";

const GLYPH = {
  follow: JoinIcon,
  reaction: WowIcon,
  comment: CommentIcon,
  taken_down: ShieldIcon,
  trip_join: JoinIcon,
  join_request: JoinIcon,
  join_accepted: JoinIcon,
  expense_added: CardIcon,
  payment_recorded: CardIcon,
  payment_reminder: CardIcon,
  plan_opened: JoinIcon,
  plan_locked: JoinIcon,
  plan_nudge: JoinIcon,
} as const;

export function NotificationRow({ notification: n }: { notification: Notification }) {
  const Icon = GLYPH[n.kind];
  return (
    <Link
      href={notificationHref(n)}
      className={cx(
        "flex min-h-16 items-start gap-3 rounded-xl border p-3 hover:border-ember/40 sm:p-4",
        n.read ? "border-hairline bg-paper" : "border-ember/40 bg-ember-soft/30",
      )}
    >
      {n.actor ? (
        <Avatar id={n.actor.id} name={n.actor.display_name} src={n.actor.avatar_url} />
      ) : (
        <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-card">
          <ShieldIcon className="h-5 w-5 text-secondary" />
        </span>
      )}
      <span className="min-w-0 flex-1">
        <span className="block text-sm leading-snug wrap-anywhere text-body">
          {n.read ? null : <span className="sr-only">New: </span>}
          <span className="font-medium text-ink">{whoLine(n)}</span> {whatLine(n)}
          {n.trip ? (
            <>
              {n.category === "money" ? " in " : n.kind === "trip_join" ? ", " : " "}
              <span className="font-medium text-ink">{n.trip.name}</span>
            </>
          ) : null}
        </span>
        {n.post ? (
          <span className="mt-0.5 line-clamp-1 text-sm wrap-anywhere text-secondary">{n.post.body}</span>
        ) : null}
        <span className="mt-0.5 block text-xs text-secondary">
          <PostTime createdAt={n.updated_at} />
        </span>
      </span>
      <Icon className={cx("mt-1 h-5 w-5 shrink-0", n.category === "money" ? "text-success" : "text-ember")} />
    </Link>
  );
}
