import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { MessagesFrame } from "@/app/messages/_components/messages-frame";
import { ThreadView } from "@/app/messages/_components/thread-view";
import { getThread } from "@/lib/messages";
import { requireProfileFor } from "@/lib/profiles";
import { isRecordId } from "@/lib/record-id";

export const metadata: Metadata = {
  title: "Messages · Jettison",
};

const HANDLE = /^[a-z0-9_]{3,30}$/i;

/** One conversation. "Not found" also covers someone who blocked the viewer. */
export default async function ThreadPage({
  params,
  searchParams,
}: {
  params: Promise<{ handle: string }>;
  searchParams: Promise<{ before?: string | string[] }>;
}) {
  const { handle } = await params;
  const known = HANDLE.test(handle);
  const profile = await requireProfileFor(known ? `/messages/${handle}` : "/messages");
  const { before: beforeParam } = await searchParams;
  const before = typeof beforeParam === "string" && isRecordId(beforeParam) ? beforeParam : null;
  const thread = known ? await getThread(handle, before) : null;
  if (!thread) notFound();

  return (
    <MessagesFrame profile={profile} active={thread.person.handle}>
      <ThreadView key={`${thread.person.id}${before ?? ""}`} initial={thread} live={before === null} />
    </MessagesFrame>
  );
}
