import Link from "next/link";

import { PostTime } from "@/app/_components/post-time";
import { Avatar } from "@/components/jettison/avatar";
import { CommentIcon, PhotoIcon, PinIcon } from "@/components/jettison/icons";
import { ReactionBar } from "@/components/jettison/reaction-bar";
import { TripStamp } from "@/components/jettison/trip-cover";
import { formatTripDates } from "@/lib/trip-dates";
import type { Post } from "@/lib/posts";

/** A post in the feed or on a profile: the trip first, then the postcard. */
export function FeedPost({ post }: { post: Post }) {
  const [cover] = post.photos;
  const open = `/posts/${post.id}`;
  return (
    <article
      aria-label={`${cover ? "Postcard" : "Note"} from ${post.author_display_name}`}
      className="overflow-hidden rounded-xl border border-hairline bg-paper shadow-[0_1px_0_rgb(122_95_60/0.04),0_10px_28px_-16px_rgb(122_95_60/0.18)]"
    >
      <PostTrip post={post} />
      {cover ? (
        <Link href={open} aria-label={`Open the postcard: ${post.body}`} className="relative block bg-card">
          {/* eslint-disable-next-line @next/next/no-img-element -- already sized on upload */}
          <img src={cover.url} alt={cover.alt} loading="lazy" className="aspect-[4/3] w-full object-cover" />
          {post.photos.length > 1 ? (
            <span className="absolute right-3 bottom-3 inline-flex items-center gap-1.5 rounded-full bg-paper/95 px-2.5 py-1 text-xs text-ink ring-1 ring-hairline">
              <PhotoIcon className="h-3.5 w-3.5" />
              {post.photos.length}
              <span className="sr-only"> photos</span>
            </span>
          ) : null}
        </Link>
      ) : null}
      <div className="flex flex-col gap-3 px-4 py-4 sm:px-5">
        <Byline post={post} />
        <PostNotice post={post} />
        <Link href={open} className="group">
          <p
            className={
              cover
                ? "font-display text-2xl leading-snug text-balance wrap-anywhere text-ink group-hover:text-ember-deep"
                : "line-clamp-6 leading-relaxed whitespace-pre-line wrap-anywhere text-body"
            }
          >
            {post.body}
          </p>
        </Link>
        {post.moment ? <MomentTag title={post.moment} /> : null}
        <div className="flex flex-wrap items-center justify-between gap-1">
          <ReactionBar postId={post.id} counts={post.reactions} mine={post.my_reactions} />
          <Link
            href={`${open}#comments`}
            aria-label={`Comments, ${post.comment_count}`}
            className="inline-flex min-h-11 items-center gap-1 px-1 text-sm text-secondary hover:text-ink"
          >
            <CommentIcon className="h-4 w-4" />
            <span className="tabular-nums">{post.comment_count}</span>
          </Link>
        </div>
      </div>
    </article>
  );
}

/** The strip above a post: the trip it's from, if the viewer may know. */
export function PostTrip({ post }: { post: Post }) {
  if (post.trip === null) return null;
  const { trip } = post;
  return (
    <Link
      href={`/trips/${trip.id}`}
      className="group flex items-center gap-3 border-b border-hairline bg-card/40 px-4 py-3"
    >
      <TripStamp trip={trip} className="shrink-0" />
      <span className="min-w-0 flex-1">
        <span className="block truncate font-display text-lg leading-tight text-ink group-hover:text-ember-deep">
          {trip.name}
        </span>
        <span className="block truncate text-xs text-secondary">
          {formatTripDates(trip.start_date, trip.end_date)}
        </span>
      </span>
      <span className="shrink-0 text-xs text-secondary">
        {trip.member_count === 1 ? "1 member" : `${trip.member_count} members`}
      </span>
    </Link>
  );
}

const AUDIENCE = {
  trip: "Trip members",
  followers: "Followers",
  public: "Public",
} as const;

export function Byline({ post }: { post: Post }) {
  return (
    <div className="flex min-w-0 items-center gap-3">
      <Link
        href={`/profile/${post.author_handle}`}
        className="group flex min-h-11 min-w-0 items-center gap-3"
      >
        <Avatar id={post.author_id} name={post.author_display_name} src={post.author_avatar_url} />
        <span className="min-w-0">
          <span className="block truncate text-sm font-medium text-ink group-hover:text-ember-deep">
            {post.author_display_name}
            {post.is_own ? <span className="font-normal text-secondary"> · you</span> : null}
          </span>
          <span className="block text-xs text-secondary">
            <PostTime createdAt={post.created_at} /> · {AUDIENCE[post.audience]}
          </span>
        </span>
      </Link>
    </div>
  );
}

/** Shown to a post's author only: why nobody else sees it. */
export function PostNotice({ post }: { post: Post }) {
  if (!post.taken_down && !post.under_review) return null;
  return (
    <div className="flex flex-col gap-1 rounded-md border border-error/40 p-3">
      <p className="text-sm font-medium text-error">
        {post.taken_down ? "Taken down" : "Under review"}
      </p>
      <p className="text-sm text-secondary">
        {post.taken_down
          ? "Removed after a report, so only you can see it now."
          : "Some people reported this. Only you can see it until a moderator decides."}
      </p>
    </div>
  );
}

export function MomentTag({ title }: { title: string }) {
  return (
    <p className="inline-flex max-w-full items-center gap-1.5 self-start rounded-full bg-ember-soft px-3 py-1 text-xs font-medium text-ink">
      <PinIcon className="h-3.5 w-3.5 shrink-0 text-ember" />
      <span className="truncate">{title}</span>
    </p>
  );
}
