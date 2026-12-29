import type { ReactNode } from "react";
import Link from "next/link";

import { ConversationList } from "@/app/messages/_components/conversation-list";
import { AppShell } from "@/components/jettison/app-shell";
import { SendIcon } from "@/components/jettison/icons";
import { cx } from "@/lib/cx";
import { listConversations } from "@/lib/messages";
import type { ProfileRow } from "@/lib/profiles";

/**
 * Conversations beside the open one on wide screens; on a phone, one or the
 * other (v0 design).
 */
export async function MessagesFrame({
  profile,
  active,
  children,
}: {
  profile: ProfileRow;
  /** The open conversation's handle; without one, phones show the list. */
  active: string | null;
  children: ReactNode;
}) {
  const conversations = await listConversations();
  return (
    <AppShell profile={profile}>
      <div className="mx-auto grid max-w-5xl grid-cols-[minmax(0,1fr)] items-start gap-6 lg:grid-cols-[320px_minmax(0,1fr)] xl:grid-cols-[360px_minmax(0,1fr)]">
        <section
          aria-labelledby="conversations"
          className={cx("flex-col gap-4 lg:sticky lg:top-20 lg:flex", active ? "hidden" : "flex")}
        >
          <header className="flex items-center justify-between gap-3">
            <h1 id="conversations" className="font-display text-3xl text-ink">
              Messages
            </h1>
            <Link
              href="/messages/new"
              className="inline-flex min-h-11 items-center gap-2 rounded-md bg-ember-deep px-4 text-sm font-medium text-paper hover:bg-ember-deep/90"
            >
              <SendIcon className="h-4 w-4" /> New message
            </Link>
          </header>
          <ConversationList conversations={conversations} active={active} />
        </section>
        <div className={cx("min-w-0", active ? "block" : "hidden lg:block")}>{children}</div>
      </div>
    </AppShell>
  );
}
