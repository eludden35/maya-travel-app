import type { Metadata } from "next";

import { MessagesFrame } from "@/app/messages/_components/messages-frame";
import { SendIcon } from "@/components/jettison/icons";
import { requireProfileFor } from "@/lib/profiles";

export const metadata: Metadata = {
  title: "Messages · Jettison",
};

export default async function MessagesPage() {
  const profile = await requireProfileFor("/messages");
  return (
    <MessagesFrame profile={profile} active={null}>
      <div className="flex min-h-[50vh] flex-col items-center justify-center rounded-xl border border-dashed border-hairline p-10 text-center">
        <span className="mb-4 inline-flex h-14 w-14 items-center justify-center rounded-full bg-ember-soft text-ember">
          <SendIcon className="h-6 w-6" />
        </span>
        <p className="font-display text-2xl text-ink">Pick up where you left off.</p>
        <p className="mt-2 max-w-sm text-sm text-secondary">
          Open a conversation, or write to someone new.
        </p>
      </div>
    </MessagesFrame>
  );
}
