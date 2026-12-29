import { AppShell } from "@/components/jettison/app-shell"
import { FeedPost } from "@/components/jettison/feed-post"
import {
  MakeUnforgettableCard,
  NotificationsPreview,
  ProfileSummary,
  UpcomingTrips,
} from "@/components/jettison/right-rail"
import { posts, trips } from "@/lib/jettison-data"

// Followers feed — chronological, no algorithm. Trip-grouped layout per §8 sketch 2.
// Pinned trip strip at the top, then posts. No algorithmic ranking copy.
export default function FollowersFeedPage() {
  const featuredTrip = trips[0] // Tokyo Long Weekend pinned at top
  const joshuaTreeTrip = trips[3]

  return (
    <AppShell
      unreadCount={3}
      rightRail={
        <div className="flex flex-col gap-4">
          <ProfileSummary />
          <NotificationsPreview />
          <UpcomingTrips />
          <MakeUnforgettableCard />
        </div>
      }
      mobileExtras={
        <>
          <UpcomingTrips />
          <MakeUnforgettableCard />
        </>
      }
    >
      <div className="max-w-2xl xl:max-w-[680px] 2xl:max-w-[760px] mx-auto">
        {/* Section header */}
        <header className="flex items-end justify-between gap-3 mb-4 sm:mb-5">
          <h1 className="font-display text-[28px] sm:text-3xl text-ink">
            Followers Feed
          </h1>
          <SortMenu />
        </header>

        {/* Pinned trip strip — Tokyo */}
        <section
          aria-label="Pinned trip"
          className="rounded-xl border border-hairline bg-paper p-3 sm:p-4 mb-4 sm:mb-5 flex items-center gap-3 sm:gap-4"
        >
          <div className="rounded-sm bg-paper px-2 py-1 ring-1 ring-hairline shrink-0">
            <p className="font-display text-[11px] leading-[1.05] tracking-wider text-ember whitespace-pre-line text-center">
              {featuredTrip.stamp.code}
            </p>
          </div>
          <div className="min-w-0 flex-1">
            <h2 className="font-display text-lg sm:text-xl text-ink leading-tight truncate">
              {featuredTrip.name}
            </h2>
            <p className="text-xs sm:text-sm text-secondary truncate">
              {featuredTrip.dateRange} · {featuredTrip.memberCount} members
            </p>
          </div>
          <a
            href={`/trips/${featuredTrip.slug}`}
            className="text-xs sm:text-sm font-medium text-ember hover:underline shrink-0 whitespace-nowrap"
          >
            Open →
          </a>
        </section>

        {/* Trip-grouped feed */}
        <div className="flex flex-col gap-4 sm:gap-5">
          <FeedPost post={posts[0]} />
          <FeedPost post={posts[1]} />

          {/* Trip-strip divider — Joshua Tree group */}
          <section
            aria-label={`Trip group: ${joshuaTreeTrip.name}`}
            className="rounded-xl border border-hairline bg-paper p-3 sm:p-4 flex items-center gap-3 sm:gap-4"
          >
            <div className="rounded-sm bg-paper px-2 py-1 ring-1 ring-hairline shrink-0">
              <p className="font-display text-[11px] leading-[1.05] tracking-wider text-ember whitespace-pre-line text-center">
                {joshuaTreeTrip.stamp.code}
              </p>
            </div>
            <div className="min-w-0 flex-1">
              <h2 className="font-display text-lg sm:text-xl text-ink leading-tight truncate">
                {joshuaTreeTrip.name}
              </h2>
              <p className="text-xs sm:text-sm text-secondary truncate">
                {joshuaTreeTrip.dateRange} · {joshuaTreeTrip.memberCount}{" "}
                members
              </p>
            </div>
          </section>

          <FeedPost post={posts[2]} />
        </div>

        {/* End of feed */}
        <p className="mt-10 text-center text-sm text-secondary">
          You&apos;re all caught up. Postcards arrive throughout the day.
        </p>
      </div>
    </AppShell>
  )
}

function SortMenu() {
  return (
    <button
      type="button"
      className="inline-flex items-center gap-2 rounded-full border border-hairline bg-paper px-3 py-2 text-sm text-body hover:bg-card transition-colors min-h-9 shrink-0"
    >
      <span className="hidden sm:inline">Most recent</span>
      <span className="sm:hidden">Recent</span>
      <svg
        aria-hidden="true"
        viewBox="0 0 24 24"
        className="h-3.5 w-3.5 text-secondary"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path d="M6 9l6 6 6-6" />
      </svg>
    </button>
  )
}
