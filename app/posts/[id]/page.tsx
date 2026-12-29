import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { PostActions } from "@/app/_components/post-actions";
import { Comments } from "@/app/posts/[id]/comments";
import { AppShell } from "@/components/jettison/app-shell";
import { Byline, MomentTag, PostNotice, PostTrip } from "@/components/jettison/feed-post";
import { BackIcon } from "@/components/jettison/icons";
import { ReactionBar } from "@/components/jettison/reaction-bar";
import { getPost } from "@/lib/posts";
import { requireProfileFor } from "@/lib/profiles";
import { isRecordId } from "@/lib/record-id";

export const metadata: Metadata = {
  title: "Postcard · Jettison",
};

/**
 * One post. "Not found" also covers a post the viewer may not see: a trip
 * they aren't on, a block, a takedown.
 */
export default async function PostPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const known = isRecordId(id);
  const profile = await requireProfileFor(known ? `/posts/${id}` : "/");
  const post = known ? await getPost(id) : null;
  if (!post) notFound();
  const isPostcard = post.photos.length > 0;

  return (
    <AppShell profile={profile}>
      <div className="mx-auto flex max-w-2xl flex-col gap-4">
        <Link
          href={post.trip ? `/trips/${post.trip.id}?tab=posts` : "/"}
          className="-ml-2 inline-flex min-h-11 items-center gap-1 self-start px-2 text-sm text-secondary hover:text-ink"
        >
          <BackIcon className="h-4 w-4" /> {post.trip ? "Posts from the trip" : "Home"}
        </Link>
        <article className="overflow-hidden rounded-xl border border-hairline bg-paper">
          <PostTrip post={post} />
          <div className="flex items-start justify-between gap-3 px-4 py-3 sm:px-5">
            <Byline post={post} />
            <PostActions post={post} leaveTo="/" />
          </div>
          {post.photos.length > 0 ? (
            <ul className="flex flex-col gap-1 bg-card">
              {post.photos.map((photo, index) => (
                <li key={photo.id}>
                  {/* eslint-disable-next-line @next/next/no-img-element -- already sized on upload */}
                  <img
                    src={photo.url}
                    alt={photo.alt || `Photo ${index + 1} of ${post.photos.length}`}
                    width={photo.width ?? undefined}
                    height={photo.height ?? undefined}
                    loading={index === 0 ? "eager" : "lazy"}
                    className="h-auto max-h-[80dvh] w-full object-contain"
                  />
                </li>
              ))}
            </ul>
          ) : null}
          <div className="flex flex-col gap-4 px-4 py-5 sm:px-5">
            <PostNotice post={post} />
            <h1
              className={
                isPostcard
                  ? "font-display text-2xl leading-snug text-balance wrap-anywhere text-ink sm:text-3xl"
                  : "text-base leading-relaxed whitespace-pre-line wrap-anywhere text-body"
              }
            >
              {post.body}
            </h1>
            {post.moment ? <MomentTag title={post.moment} /> : null}
            <ReactionBar postId={post.id} counts={post.reactions} mine={post.my_reactions} />
          </div>
        </article>
        <Comments postId={post.id} open={!post.taken_down && !post.under_review} />
      </div>
    </AppShell>
  );
}
