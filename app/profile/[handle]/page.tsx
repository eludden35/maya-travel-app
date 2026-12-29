import Link from "next/link"
import { notFound } from "next/navigation"
import { AppShell } from "@/components/jettison/app-shell"
import { TripPostcard } from "@/components/jettison/trip-postcard"
import {
  CommentIcon,
  PaperPlaneIcon,
  PhotosIcon,
  ReactionJoinIcon,
} from "@/components/jettison/icons"
import { JtsnPostmark } from "@/components/jettison/jtsn-stamp"
import { members, posts, trips } from "@/lib/jettison-data"

type Params = Promise<{ handle: string }>

export default async function ProfilePage({ params }: { params: Params }) {
  const { handle } = await params
  const member = Object.values(members).find((m) => m.handle === handle)
  if (!member) notFound()

  // Demo: Maya's profile shows her recent trips and posts.
  const myTrips = [trips[0], trips[1], trips[2]]
  const myPosts = posts

  return (
    <AppShell unreadCount={3} mobileExtras={null}>
      <div className="max-w-3xl xl:max-w-5xl 2xl:max-w-6xl mx-auto">
        {/* Profile header */}
        <section className="relative rounded-xl border border-hairline bg-paper p-4 sm:p-6 mb-6 overflow-hidden">
          <JtsnPostmark
            size={88}
            className="hidden sm:block absolute -right-3 -top-3 opacity-50 -rotate-12"
          />

          <div className="flex items-start gap-4 sm:gap-5">
            <img
              src={member.avatar || "/placeholder.svg"}
              alt={`${member.name}'s avatar`}
              className="h-20 w-20 sm:h-24 sm:w-24 rounded-full object-cover ring-2 ring-paper shadow-[0_4px_18px_-8px_rgba(122,95,60,0.45)] shrink-0"
            />
            <div className="min-w-0 flex-1">
              <h1 className="font-display text-2xl sm:text-3xl text-ink leading-tight truncate">
                {member.name}
              </h1>
              <p className="text-sm text-secondary truncate">
                @{member.handle}
              </p>
              <p className="mt-3 text-sm sm:text-base text-body leading-relaxed max-w-md">
                Travel-obsessed desert chaser. Collecting places, people, and
                moments worth remembering.
              </p>

              <div className="mt-3 inline-flex items-center gap-2 rounded-full bg-card px-3 py-1 text-xs text-secondary">
                <img
                  src={members.jamie.avatar || "/placeholder.svg"}
                  alt=""
                  className="h-5 w-5 rounded-full object-cover"
                />
                Follows Jamie Rivera
              </div>
            </div>
          </div>

          {/* Stats — full-width grid on mobile, capped on larger */}
          <dl className="mt-5 grid grid-cols-3 gap-3 sm:max-w-sm">
            <div>
              <dt className="text-[11px] uppercase tracking-wider text-secondary">
                Trips
              </dt>
              <dd className="font-display text-xl sm:text-2xl text-ink">
                132
              </dd>
            </div>
            <div>
              <dt className="text-[11px] uppercase tracking-wider text-secondary">
                Followers
              </dt>
              <dd className="font-display text-xl sm:text-2xl text-ink">
                1,782
              </dd>
            </div>
            <div>
              <dt className="text-[11px] uppercase tracking-wider text-secondary">
                Following
              </dt>
              <dd className="font-display text-xl sm:text-2xl text-ink">
                98
              </dd>
            </div>
          </dl>

          {/* Actions — full-width primary on mobile, inline on sm+ */}
          <div className="mt-5 flex items-center gap-2">
            <button
              type="button"
              className="flex-1 sm:flex-none inline-flex items-center justify-center rounded-md bg-ember px-5 py-2.5 text-sm font-medium text-paper hover:bg-ember/90 min-h-11"
            >
              Follow
            </button>
            <button
              type="button"
              aria-label="Send a trip note"
              className="h-11 w-11 inline-flex items-center justify-center rounded-md border border-hairline bg-paper text-ink hover:bg-card"
            >
              <PaperPlaneIcon className="h-5 w-5" />
            </button>
            <button
              type="button"
              aria-label="More actions"
              className="h-11 w-11 inline-flex items-center justify-center rounded-md border border-hairline bg-paper text-ink hover:bg-card"
            >
              <svg viewBox="0 0 24 24" className="h-5 w-5" fill="currentColor" aria-hidden="true">
                <circle cx="5" cy="12" r="1.6" />
                <circle cx="12" cy="12" r="1.6" />
                <circle cx="19" cy="12" r="1.6" />
              </svg>
            </button>
          </div>
        </section>

        {/* Upcoming & recent trips — horizontal scroller on mobile */}
        <section aria-labelledby="recent-trips" className="mb-8">
          <header className="flex items-center justify-between mb-3">
            <h2
              id="recent-trips"
              className="font-display text-xl text-ink"
            >
              Upcoming &amp; recent trips
            </h2>
            <Link
              href="/trips"
              className="text-sm text-ember hover:underline"
            >
              View all
            </Link>
          </header>

          <ul className="flex gap-4 overflow-x-auto -mx-4 px-4 pb-1 sm:mx-0 sm:px-0 sm:pb-0 sm:grid sm:grid-cols-2 md:grid-cols-3">
            {myTrips.map((t) => (
              <li
                key={t.id}
                className="shrink-0 w-[260px] sm:w-auto"
              >
                <TripPostcard trip={t} />
              </li>
            ))}
          </ul>
        </section>

        {/* Posts from trips */}
        <section aria-labelledby="posts-from-trips">
          <h2
            id="posts-from-trips"
            className="font-display text-xl text-ink mb-4"
          >
            Posts from trips
          </h2>

          <ul className="flex flex-col gap-4">
            {myPosts.map((p) => (
              <li key={p.id}>
                <article className="rounded-xl border border-hairline bg-paper overflow-hidden grid grid-cols-[112px_1fr] sm:grid-cols-[200px_1fr]">
                  <Link
                    href={`/posts/${p.slug}`}
                    className="block bg-card overflow-hidden"
                  >
                    <img
                      src={p.image || "/placeholder.svg"}
                      alt={p.imageAlt}
                      className="h-full w-full object-cover"
                    />
                  </Link>
                  <div className="p-3 sm:p-4 min-w-0">
                    <div className="flex items-center gap-2 mb-1 min-w-0">
                      <div className="rounded-sm bg-paper px-1.5 py-0.5 ring-1 ring-hairline shrink-0">
                        <p className="font-display text-[9px] leading-[1.05] tracking-wider text-ember whitespace-pre-line text-center">
                          {p.trip.stamp.code}
                        </p>
                      </div>
                      <p className="text-[11px] sm:text-xs text-secondary truncate">
                        <span className="font-medium text-ink">
                          {p.trip.name}
                        </span>{" "}
                        · {p.publishedAt}
                      </p>
                    </div>
                    <Link href={`/posts/${p.slug}`}>
                      <h3 className="font-display text-base sm:text-xl text-ink leading-snug text-balance hover:text-ember line-clamp-2">
                        {p.caption}
                      </h3>
                    </Link>
                    <ul className="mt-3 flex items-center gap-3 sm:gap-4 text-xs text-secondary">
                      <li className="inline-flex items-center gap-1.5">
                        <ReactionJoinIcon className="h-4 w-4" />
                        <span className="tabular-nums">
                          {p.reactions.join}
                        </span>
                      </li>
                      <li className="inline-flex items-center gap-1.5">
                        <CommentIcon className="h-4 w-4" />
                        <span className="tabular-nums">
                          {p.commentCount + 4}
                        </span>
                      </li>
                      <li className="inline-flex items-center gap-1.5">
                        <PhotosIcon className="h-4 w-4" />
                        <span className="tabular-nums">{p.photoCount}</span>
                      </li>
                    </ul>
                  </div>
                </article>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </AppShell>
  )
}
