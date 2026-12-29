import Link from "next/link"
import type { Post } from "@/lib/jettison-data"
import {
  CommentIcon,
  CompassIcon,
  MapPinIcon,
  PhotosIcon,
} from "./icons"

type Props = {
  post: Post
}

// Feed = Trip-grouped header + postcard. Caption in Fraunces, image dominant.
export function FeedPost({ post }: Props) {
  return (
    <article className="rounded-xl border border-hairline bg-paper overflow-hidden shadow-[0_1px_0_rgba(122,95,60,0.04),0_10px_28px_-16px_rgba(122,95,60,0.18)]">
      {/* Trip strip header — Trip is the protagonist, not the post */}
      <header className="flex items-center gap-3 px-4 py-3 border-b border-hairline bg-card/40">
        <Link
          href={`/trips/${post.trip.slug}`}
          className="flex items-center gap-3 group"
        >
          <div className="rounded-sm bg-paper px-2 py-1 ring-1 ring-hairline">
            <p className="font-display text-[10px] leading-[1.05] tracking-wider text-ember whitespace-pre-line text-center">
              {post.trip.stamp.code}
            </p>
          </div>
          <div>
            <h3 className="font-display text-lg leading-tight text-ink group-hover:text-ember transition-colors">
              {post.trip.name}
            </h3>
            <p className="text-xs text-secondary">{post.trip.dateRange}</p>
          </div>
        </Link>
        <span className="ml-auto text-xs text-secondary">
          {post.trip.memberCount} members
        </span>
      </header>

      {/* Image — postcard-vertical aspect, image-dominant */}
      <Link
        href={`/posts/${post.slug}`}
        className="relative block bg-card"
        aria-label={`Open post: ${post.caption}`}
      >
        <div className="aspect-[4/3] overflow-hidden">
          <img
            src={post.image || "/placeholder.svg"}
            alt={post.imageAlt}
            className="h-full w-full object-cover"
          />
        </div>

        {/* Author byline as a small "stamped" overlay */}
        <div className="absolute top-3 right-3 rounded-full bg-paper/95 ring-1 ring-hairline px-2.5 py-1 text-xs text-ink">
          <span className="font-medium">{post.author.name.split(" ")[0]}</span>
          <span className="text-secondary"> · {timeAgo(post.publishedAt)}</span>
        </div>
      </Link>

      <div className="px-5 py-4">
        <Link href={`/posts/${post.slug}`}>
          <h2 className="font-display text-2xl leading-snug text-ink text-balance">
            {post.caption}
          </h2>
        </Link>

        <div className="mt-4 flex items-center justify-between gap-3 flex-wrap">
          <ul className="flex items-center gap-4 text-sm text-secondary">
            <li className="inline-flex items-center gap-1.5">
              <CompassIcon className="h-4 w-4" />
              <span className="tabular-nums">{post.reactions.join}</span>
              <span className="sr-only">"I'd join" reactions</span>
            </li>
            <li className="inline-flex items-center gap-1.5">
              <CommentIcon className="h-4 w-4" />
              <span className="tabular-nums">{post.commentCount + 4}</span>
              <span className="sr-only">comments</span>
            </li>
            <li className="inline-flex items-center gap-1.5">
              <PhotosIcon className="h-4 w-4" />
              <span className="tabular-nums">{post.photoCount}</span>
              <span className="sr-only">photos</span>
            </li>
          </ul>

          <span className="inline-flex items-center gap-1.5 rounded-full bg-ember-soft text-ember px-3 py-1 text-xs font-medium">
            <MapPinIcon className="h-3.5 w-3.5" />
            <span>Tagged to {post.taggedMoment}</span>
          </span>
        </div>
      </div>
    </article>
  )
}

function timeAgo(label: string) {
  // Demo helper — the seed data already includes a friendly publish line.
  // Show a relative-feel suffix for the byline overlay.
  if (label.includes("17")) return "2h ago"
  if (label.includes("18")) return "5h ago"
  return "1d ago"
}
