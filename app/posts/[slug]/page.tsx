import Link from "next/link"
import { notFound } from "next/navigation"
import { AppShell } from "@/components/jettison/app-shell"
import {
  CommentIcon,
  MapPinIcon,
  PaperPlaneIcon,
  PhotosIcon,
  ReactionJoinIcon,
  ReactionSaveIcon,
  ReactionWowIcon,
} from "@/components/jettison/icons"
import { AvatarStack } from "@/components/jettison/avatar-stack"
import { members, postsBySlug } from "@/lib/jettison-data"

type Params = Promise<{ slug: string }>

const comments = [
  {
    author: members.evan,
    when: "May 17",
    text: "This city never stops showing off.",
    glyph: "save",
  },
  {
    author: members.jamie,
    when: "May 17",
    text: "Take me back to that ramen after this.",
    glyph: "join",
  },
  {
    author: members.leah,
    when: "May 17",
    text: "The lights, the energy, everything.",
    glyph: "wow",
  },
  {
    author: members.alex,
    when: "May 17",
    text: "Captured Tokyo perfectly.",
    glyph: "save",
  },
] as const

export default async function PostDetailPage({ params }: { params: Params }) {
  const { slug } = await params
  const post = postsBySlug[slug]
  if (!post) notFound()

  return (
    <AppShell unreadCount={3} mobileExtras={null}>
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_300px] xl:grid-cols-[minmax(0,1fr)_340px] 2xl:grid-cols-[minmax(0,1fr)_400px]">
        {/* Main column */}
        <div>
          {/* Trip header */}
          <header className="rounded-xl border border-hairline bg-paper p-3 sm:p-4 mb-4 sm:mb-5 flex items-center gap-3 sm:gap-4">
            <div className="rounded-sm bg-paper px-2 py-1 ring-1 ring-hairline shrink-0">
              <p className="font-display text-[11px] leading-[1.05] tracking-wider text-ember whitespace-pre-line text-center">
                {post.trip.stamp.code}
              </p>
            </div>
            <div className="min-w-0 flex-1">
              <Link
                href={`/trips/${post.trip.slug}`}
                className="font-display text-lg sm:text-xl text-ink leading-tight hover:text-ember block truncate"
              >
                {post.trip.name}
              </Link>
              <p className="text-xs sm:text-sm text-secondary truncate">
                {post.trip.dateRange}
              </p>
            </div>
            <div className="hidden sm:flex items-center gap-3 shrink-0">
              <AvatarStack members={post.trip.members} max={4} size="sm" />
              <span className="hidden md:inline text-xs text-secondary">
                {post.trip.memberCount} members
              </span>
              <Link
                href={`/trips/${post.trip.slug}`}
                className="rounded-md border border-hairline px-3 py-1.5 text-sm hover:bg-card text-ink inline-flex items-center gap-1 min-h-9"
              >
                View trip
                <svg
                  viewBox="0 0 24 24"
                  className="h-3 w-3 text-secondary"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <path d="M6 9l6 6 6-6" />
                </svg>
              </Link>
            </div>
            {/* Mobile: compact "View trip" link */}
            <Link
              href={`/trips/${post.trip.slug}`}
              className="sm:hidden text-ember text-sm font-medium shrink-0"
              aria-label={`Open ${post.trip.name}`}
            >
              View →
            </Link>
          </header>

          {/* Post card */}
          <article className="rounded-xl border border-hairline bg-paper overflow-hidden">
            <div className="flex items-center justify-between gap-3 px-4 py-3 border-b border-hairline">
              <div className="flex items-center gap-3 min-w-0">
                <img
                  src={post.author.avatar || "/placeholder.svg"}
                  alt=""
                  className="h-10 w-10 rounded-full object-cover shrink-0"
                />
                <div className="min-w-0">
                  <p className="font-medium text-ink leading-tight truncate">
                    {post.author.name}
                  </p>
                  <p className="text-xs text-secondary">
                    {post.publishedAt}
                  </p>
                </div>
              </div>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-success/10 text-success px-2.5 py-1 text-xs font-medium shrink-0">
                <span className="h-1.5 w-1.5 rounded-full bg-success" />
                Published
              </span>
            </div>

            <div className="aspect-[4/3] overflow-hidden bg-card">
              <img
                src={post.image || "/placeholder.svg"}
                alt={post.imageAlt}
                className="h-full w-full object-cover"
              />
            </div>

            <div className="px-4 sm:px-5 py-5">
              <h1 className="font-display text-2xl sm:text-3xl text-ink text-balance leading-snug">
                {post.caption}
              </h1>
              {post.body ? (
                <p className="mt-3 text-body leading-relaxed">
                  {post.body}
                </p>
              ) : null}

              <div className="mt-4 flex items-center justify-between gap-3 flex-wrap">
                <ul className="flex items-center gap-4 text-sm text-secondary">
                  <li className="inline-flex items-center gap-1.5">
                    <ReactionJoinIcon className="h-4 w-4" />
                    <span className="tabular-nums">
                      {post.reactions.join}
                    </span>
                  </li>
                  <li className="inline-flex items-center gap-1.5">
                    <ReactionSaveIcon className="h-4 w-4" />
                    <span className="tabular-nums">
                      {post.reactions.save}
                    </span>
                  </li>
                  <li className="inline-flex items-center gap-1.5">
                    <PhotosIcon className="h-4 w-4" />
                    <span className="tabular-nums">{post.photoCount}</span>
                  </li>
                </ul>
                <span className="inline-flex items-center gap-1.5 rounded-full bg-ember-soft text-ember px-3 py-1 text-xs font-medium">
                  <MapPinIcon className="h-3.5 w-3.5" />
                  Tagged to {post.taggedMoment}
                </span>
              </div>

              {/* Reaction bar — horizontally scrollable on small screens */}
              <div className="mt-4 -mx-4 sm:mx-0 px-4 sm:px-0">
                <div className="flex items-center gap-2 overflow-x-auto sm:overflow-visible sm:flex-wrap pb-1 sm:pb-0">
                  <ReactionButton
                    icon={<ReactionJoinIcon className="h-5 w-5" />}
                    label="I'd join"
                    count={post.reactions.join}
                  />
                  <ReactionButton
                    icon={<ReactionSaveIcon className="h-5 w-5" />}
                    label="Save"
                    count={post.reactions.save}
                  />
                  <ReactionButton
                    icon={<ReactionWowIcon className="h-5 w-5" />}
                    label="Wow"
                    count={post.reactions.wow}
                  />
                  <button
                    type="button"
                    className="ml-auto sm:ml-auto inline-flex items-center gap-1.5 text-sm text-secondary hover:text-ink shrink-0 px-2 min-h-9"
                  >
                    <CommentIcon className="h-4 w-4" />
                    <span className="tabular-nums">
                      {comments.length}
                    </span>
                    <span className="hidden sm:inline">comments</span>
                  </button>
                </div>
              </div>
            </div>
          </article>

          {/* Comments */}
          <section
            aria-labelledby="comments"
            className="mt-5 rounded-xl border border-hairline bg-paper p-4 sm:p-5"
          >
            <h2
              id="comments"
              className="text-sm font-medium text-ink mb-4"
            >
              Comments ({comments.length})
            </h2>

            <ul className="flex flex-col gap-4">
              {comments.map((c, i) => (
                <li key={i} className="flex items-start gap-3">
                  <img
                    src={c.author.avatar || "/placeholder.svg"}
                    alt=""
                    className="h-9 w-9 rounded-full object-cover shrink-0"
                  />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <p className="font-medium text-ink text-sm">
                        {c.author.name}
                      </p>
                      <span className="text-xs text-secondary">
                        {c.when}
                      </span>
                    </div>
                    <p className="text-body text-sm leading-relaxed mt-0.5">
                      {c.text}
                    </p>
                  </div>
                  <span
                    className="text-secondary mt-1 shrink-0"
                    aria-hidden="true"
                  >
                    {c.glyph === "join" ? (
                      <ReactionJoinIcon className="h-4 w-4" />
                    ) : c.glyph === "save" ? (
                      <ReactionSaveIcon className="h-4 w-4" />
                    ) : (
                      <ReactionWowIcon className="h-4 w-4" />
                    )}
                  </span>
                </li>
              ))}
            </ul>

            {/* Composer — sticky above the bottom tab bar on mobile */}
            <div
              role="form"
              aria-label="Write a comment"
              className="mt-5 flex items-center gap-1 rounded-full border border-hairline bg-card pl-4 pr-1 py-1"
            >
              <label htmlFor="comment-input" className="sr-only">
                Write a comment
              </label>
              <input
                id="comment-input"
                type="text"
                placeholder="Write a comment..."
                className="flex-1 min-w-0 bg-transparent text-sm text-ink placeholder:text-secondary focus:outline-none py-2"
              />
              <button
                type="button"
                aria-label="Add photo"
                className="hidden sm:inline-flex h-9 w-9 items-center justify-center rounded-full text-secondary hover:bg-paper hover:text-ink"
              >
                <PhotosIcon className="h-4 w-4" />
              </button>
              <button
                type="button"
                aria-label="Add reaction glyph"
                className="hidden sm:inline-flex h-9 w-9 items-center justify-center rounded-full text-secondary hover:bg-paper hover:text-ink"
              >
                <ReactionWowIcon className="h-4 w-4" />
              </button>
              <button
                type="button"
                aria-label="Send comment"
                className="h-10 w-10 inline-flex items-center justify-center rounded-full bg-ember text-paper hover:bg-ember/90 shrink-0"
              >
                <PaperPlaneIcon className="h-4 w-4" />
              </button>
            </div>
          </section>
        </div>

        {/* Trip moments — sidebar on lg+, inline below post on mobile */}
        <aside aria-labelledby="trip-moments">
          <section className="rounded-xl border border-hairline bg-paper p-4 lg:sticky lg:top-24">
            <h2
              id="trip-moments"
              className="text-sm font-medium text-ink mb-3"
            >
              Trip moments
            </h2>

            {/* Mobile/tablet: horizontal scroller. Desktop: vertical stack. */}
            <ul className="flex gap-3 overflow-x-auto -mx-4 px-4 pb-1 lg:flex-col lg:gap-4 lg:overflow-visible lg:mx-0 lg:px-0 lg:pb-0">
              <TripMoment
                title="Neon nights and no wrong turns."
                when="May 17"
                image="/jettison/posts/neon-nights.jpg"
                members={post.trip.members}
                memberMax={3}
                active
              />
              <TripMoment
                title="Tiny izakaya, big memories."
                when="May 18"
                image="/jettison/posts/izakaya.jpg"
                members={post.trip.members}
                memberMax={3}
              />
              <TripMoment
                title="Temple strolls and quiet corners."
                when="May 19"
                image="/jettison/posts/temple-strolls.jpg"
                members={post.trip.members}
                memberMax={3}
              />
            </ul>

            <Link
              href={`/trips/${post.trip.slug}`}
              className="mt-4 flex items-center justify-center rounded-md border border-hairline py-2.5 text-sm text-ink hover:bg-card transition-colors min-h-11"
            >
              View all posts
            </Link>
          </section>
        </aside>
      </div>
    </AppShell>
  )
}

function ReactionButton({
  icon,
  label,
  count,
}: {
  icon: React.ReactNode
  label: string
  count: number
}) {
  return (
    <button
      type="button"
      className="inline-flex items-center gap-1.5 rounded-full border border-hairline bg-paper px-3 py-2 text-sm text-ink hover:border-ember hover:text-ember transition-colors shrink-0 min-h-9"
    >
      <span className="text-ember">{icon}</span>
      <span>{label}</span>
      <span className="tabular-nums text-xs text-secondary">{count}</span>
    </button>
  )
}

type Member = (typeof comments)[number]["author"]

function TripMoment({
  title,
  when,
  image,
  members: ms,
  memberMax,
  active,
}: {
  title: string
  when: string
  image: string
  members: Member[]
  memberMax: number
  active?: boolean
}) {
  return (
    <li
      className={
        (active
          ? "rounded-lg border border-ember bg-ember-soft/40 p-2"
          : "rounded-lg p-2 hover:bg-card transition-colors") +
        " shrink-0 w-44 lg:w-auto"
      }
    >
      <div className="aspect-[4/3] overflow-hidden rounded-md bg-card mb-2">
        <img
          src={image || "/placeholder.svg"}
          alt=""
          className="h-full w-full object-cover"
        />
      </div>
      <p className="font-display text-sm text-ink leading-tight">{title}</p>
      <p className="text-xs text-secondary mt-0.5">{when}</p>
      <div className="mt-2">
        <AvatarStack members={ms} max={memberMax} size="sm" />
      </div>
    </li>
  )
}
