import type { Metadata } from "next";
import Link from "next/link";

import { AppShell } from "@/components/jettison/app-shell";
import { Avatar } from "@/components/jettison/avatar";
import { ForwardIcon, PeopleIcon } from "@/components/jettison/icons";
import { PageHeader } from "@/components/jettison/page-header";
import { StateCard } from "@/components/jettison/state-card";
import { listPeopleToWrite } from "@/lib/messages";
import { requireProfileFor } from "@/lib/profiles";

export const metadata: Metadata = {
  title: "New message · Jettison",
};

/** Who to write to: trip-mates first, then people the viewer follows. */
export default async function NewMessagePage() {
  const profile = await requireProfileFor("/messages/new");
  const people = await listPeopleToWrite();
  return (
    <AppShell profile={profile}>
      <div className="mx-auto max-w-xl">
        <PageHeader title="New message" backHref="/messages" backLabel="Back to messages" />
        {people.length === 0 ? (
          <StateCard icon={<PeopleIcon className="h-8 w-8 text-secondary" />} title="No one here yet.">
            People you travel with or follow show up here. You can also write to someone from their
            profile.
          </StateCard>
        ) : (
          <ul className="divide-y divide-hairline rounded-xl border border-hairline bg-paper">
            {people.map((person) => (
              <li key={person.id}>
                <Link href={`/messages/${person.handle}`} className="flex min-h-16 items-center gap-3 px-4 py-2 hover:bg-card">
                  <Avatar id={person.id} name={person.display_name} src={person.avatar_url} />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-medium text-ink">{person.display_name}</span>
                    <span className="block truncate text-xs text-secondary">@{person.handle}</span>
                  </span>
                  <ForwardIcon className="h-4 w-4 shrink-0 text-secondary" />
                </Link>
              </li>
            ))}
          </ul>
        )}
      </div>
    </AppShell>
  );
}
