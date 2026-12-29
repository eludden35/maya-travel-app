import Link from "next/link";

import { createTripPostAction } from "@/app/_actions/posts-actions";
import { PostActions } from "@/app/_components/post-actions";
import { NoteComposer } from "@/app/trips/_components/note-composer";
import { Byline, FeedPost, PostNotice } from "@/components/jettison/feed-post";
import { CommentIcon, NoteIcon, PhotoIcon } from "@/components/jettison/icons";
import { StateCard } from "@/components/jettison/state-card";
import { DataAccessError } from "@/lib/errors";
import { getTripPosts, type Post, type TripPostsPage } from "@/lib/posts";

const HEADING = "font-display text-xl text-ink";

/**
 * The Posts tab: notes and photo postcards from the trip, for its members
 * (Bead tripplanner-2o5.6; test plan S6). Newest first, 50 at a time. Each
 * is signed with its author's name, even across a block (founder decision
 * Q5). Its author can delete it; anyone else can report it. Text renders as
 * text, so markup in a note never runs (S6 step 4).
 */
export async function TripPosts({
  tripId,
  before,
}: {
  tripId: string;
  before: string | null;
}) {
  let page: TripPostsPage | null = null;
  try {
    page = await getTripPosts(tripId, before ?? undefined);
  } catch (error) {
    // The notes fail on their own; the rest of the trip page still works.
    if (!(error instanceof DataAccessError)) {
      throw error;
    }
    console.error(error);
  }
  const oldest = page?.posts.at(-1);

  return (
    <section aria-labelledby="trip-posts" className="flex flex-col gap-4">
      <div className="flex items-center justify-between gap-3">
        <h2 id="trip-posts" className={HEADING}>
          Posts
        </h2>
        <Link
          href={`/compose?trip=${tripId}`}
          className="inline-flex min-h-11 items-center gap-2 rounded-md bg-ember-deep px-4 text-sm font-medium text-paper hover:bg-ember-deep/90"
        >
          <PhotoIcon className="h-4 w-4" /> Write a postcard
        </Link>
      </div>
      <NoteComposer action={createTripPostAction.bind(null, tripId)} />

      {page === null ? (
        <StateCard tone="problem" title="The posts didn't load.">
          Refresh the page to try again.
        </StateCard>
      ) : page.posts.length === 0 ? (
        before ? (
          <p className="text-sm text-secondary">There are no older posts.</p>
        ) : (
          <StateCard icon={<NoteIcon className="h-8 w-8 text-secondary" />} title="No posts yet.">
            Pin the first note: flight times, where you&apos;re staying, the plan for Saturday.
          </StateCard>
        )
      ) : (
        <ol className="flex flex-col gap-4">
          {page.posts.map((post) => (
            <li key={post.id}>
              {post.photos.length > 0 ? <FeedPost post={{ ...post, trip: null }} /> : <NoteCard post={post} />}
            </li>
          ))}
        </ol>
      )}

      {page?.hasOlder && oldest ? (
        <Link
          href={`/trips/${tripId}?tab=posts&before=${oldest.id}`}
          className="inline-flex min-h-11 items-center self-center rounded-md border border-hairline bg-paper px-4 text-sm font-medium hover:bg-card"
        >
          Show older posts
        </Link>
      ) : null}
      {before ? (
        <Link
          href={`/trips/${tripId}?tab=posts`}
          className="inline-flex min-h-11 items-center self-center px-4 text-sm text-secondary underline underline-offset-4 hover:text-ink"
        >
          Back to the newest posts
        </Link>
      ) : null}
    </section>
  );
}

/** What a public trip shows people who aren't on it. */
export async function PublicPosts({ tripId }: { tripId: string }) {
  const { posts } = await getTripPosts(tripId);
  if (posts.length === 0) return null;
  return (
    <section aria-labelledby="public-posts" className="flex flex-col gap-4">
      <h2 id="public-posts" className={HEADING}>
        Postcards
      </h2>
      <ol className="flex flex-col gap-4">
        {posts.map((post) => (
          <li key={post.id}>
            <FeedPost post={{ ...post, trip: null }} />
          </li>
        ))}
      </ol>
    </section>
  );
}

/** What a trip tab shows while it loads. */
export function TabSkeleton({ title, loading }: { title: string; loading: string }) {
  return (
    <section aria-label={title} className="flex flex-col gap-4">
      <h2 className={HEADING}>{title}</h2>
      <p className="sr-only" role="status">
        {loading}
      </p>
      <div aria-hidden="true" className="h-40 animate-pulse rounded-xl border border-hairline bg-paper" />
      <div aria-hidden="true" className="h-28 animate-pulse rounded-xl bg-card" />
    </section>
  );
}

function NoteCard({ post }: { post: Post }) {
  return (
    <article
      aria-label={`Note from ${post.author_display_name}`}
      className="flex flex-col gap-3 rounded-xl border border-hairline bg-paper p-4 sm:p-5"
    >
      <div className="flex items-start justify-between gap-3">
        <Byline post={post} />
        <PostActions post={post} leaveTo={null} />
      </div>
      <PostNotice post={post} />
      <p className="leading-relaxed whitespace-pre-line wrap-anywhere text-body">{post.body}</p>
      <Link
        href={`/posts/${post.id}#comments`}
        className="-mb-2 inline-flex min-h-11 items-center gap-1.5 self-start text-sm text-secondary hover:text-ink"
      >
        <CommentIcon className="h-4 w-4" />
        {post.comment_count === 0
          ? "Comment"
          : post.comment_count === 1
            ? "1 comment"
            : `${post.comment_count} comments`}
      </Link>
    </article>
  );
}
