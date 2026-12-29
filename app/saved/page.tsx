import type { Metadata } from "next";

import { AppShell } from "@/components/jettison/app-shell";
import { FeedPost } from "@/components/jettison/feed-post";
import { SaveIcon } from "@/components/jettison/icons";
import { PageHeader } from "@/components/jettison/page-header";
import { StateCard } from "@/components/jettison/state-card";
import { listSavedPosts } from "@/lib/posts";
import { requireProfileFor } from "@/lib/profiles";

export const metadata: Metadata = {
  title: "Saved · Jettison",
};

/** Posts the viewer pressed Save on. Only they see this list. */
export default async function SavedPage() {
  const profile = await requireProfileFor("/saved");
  const posts = await listSavedPosts();
  return (
    <AppShell profile={profile}>
      <div className="mx-auto max-w-2xl">
        <PageHeader title="Saved" backHref="/" backLabel="Home" />
        {posts.length === 0 ? (
          <StateCard icon={<SaveIcon className="h-8 w-8 text-secondary" />} title="Nothing saved yet.">
            Press Save on a postcard to keep it here for later.
          </StateCard>
        ) : (
          <ol className="flex flex-col gap-5">
            {posts.map((post) => (
              <li key={post.id}>
                <FeedPost post={post} />
              </li>
            ))}
          </ol>
        )}
      </div>
    </AppShell>
  );
}
