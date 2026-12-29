import Link from "next/link";

import { BlockLink } from "@/app/_components/block-link";
import { FollowButton } from "@/app/_components/follow-button";
import { ModeratorLink } from "@/app/_components/moderator-link";
import { AppShell } from "@/components/jettison/app-shell";
import { Avatar } from "@/components/jettison/avatar";
import { ForwardIcon, PlusIcon } from "@/components/jettison/icons";
import { JtsnPostmark } from "@/components/jettison/jtsn-stamp";
import {
  ProfileSummary,
  SideCard,
  TravelCard,
  UpcomingTrips,
} from "@/components/jettison/side-cards";
import { FeedPost } from "@/components/jettison/feed-post";
import { StateCard, Suitcase } from "@/components/jettison/state-card";
import { TripStamp } from "@/components/jettison/trip-cover";
import { getBlockedProfileIds } from "@/lib/blocks";
import { getFollowCounts } from "@/lib/follows";
import {
  isSignedIn,
  listDiscoverableProfilesExcluding,
  requireProfile,
  type DiscoverableProfile,
} from "@/lib/profiles";
import { getFeed } from "@/lib/posts";
import { formatTripDates } from "@/lib/trip-dates";
import { splitTrips, todayIso } from "@/lib/trip-look";
import { listTripCards, type TripCard } from "@/lib/trips";

/**
 * Home. Signed out: a welcome with sign-in. Signed in: the next trip on top,
 * then the feed: posts from the viewer's trips and the people they follow,
 * newest first (no ranking). The side column has their trips and people to
 * follow.
 *
 * Signed-in users without a profile go to `/onboarding/handle` first.
 */
export default async function Home({
  searchParams,
}: {
  searchParams: Promise<{ before?: string | string[] }>;
}) {
  if (!(await isSignedIn())) {
    return <Welcome />;
  }
  const profile = await requireProfile();

  // Blocked ids first: the discover query filters by them.
  const blockedIds = await getBlockedProfileIds();
  const { before: beforeParam } = await searchParams;
  const before =
    typeof beforeParam === "string" && /^\d{12,15}(\.\d+)?$/.test(beforeParam) ? Number(beforeParam) : null;
  const [counts, discoverable, trips, feed] = await Promise.all([
    getFollowCounts(profile.id),
    listDiscoverableProfilesExcluding(profile.id, 6, { excludeIds: blockedIds }),
    listTripCards(),
    getFeed(before),
  ]);
  const { upcoming } = splitTrips(trips, todayIso());
  const [next] = upcoming;

  return (
    <AppShell
      profile={profile}
      aside={
        <>
          <ProfileSummary profile={profile} trips={trips.length} counts={counts} />
          <UpcomingTrips trips={upcoming.slice(0, 3)} />
          <PeopleToFollow people={discoverable} />
          <TravelCard />
        </>
      }
    >
      <div className="mx-auto flex max-w-2xl flex-col gap-5">
        <header className="flex flex-wrap items-end justify-between gap-4">
          <div className="min-w-0">
            <h1 className="font-display text-3xl leading-tight wrap-anywhere text-ink sm:text-4xl">
              Hello, {profile.display_name}
            </h1>
            <p className="mt-1 text-sm text-secondary">
              {upcoming.length === 0
                ? "Nothing on the calendar yet."
                : upcoming.length === 1
                  ? "One trip coming up."
                  : `${upcoming.length} trips coming up.`}
            </p>
          </div>
          <Link
            href="/trips/new"
            className="inline-flex min-h-11 items-center gap-2 rounded-md bg-ember-deep px-5 text-sm font-medium text-paper hover:bg-ember-deep/90"
          >
            <PlusIcon className="h-4 w-4" />
            Plan a trip
          </Link>
        </header>

        {profile.is_moderator ? <ModeratorLink /> : null}

        {next ? <NextTrip trip={next} /> : null}

        <section aria-labelledby="feed" className="flex flex-col gap-4">
          <h2 id="feed" className="font-display text-xl text-ink">
            {before ? "Earlier" : "Latest postcards"}
          </h2>
          {feed.posts.length > 0 ? (
            <ol className="flex flex-col gap-5">
              {feed.posts.map((post) => (
                <li key={post.id}>
                  <FeedPost post={post} />
                </li>
              ))}
            </ol>
          ) : feed.next === null && !before ? (
            <StateCard icon={<Suitcase />} title={trips.length === 0 ? "Your first trip starts here." : "No postcards yet."}>
              {trips.length === 0
                ? "Plan one and invite your crew, or follow people to see what they share."
                : "Posts from your trips and the people you follow show up here."}
            </StateCard>
          ) : null}
          {feed.next !== null ? (
            <Link
              href={`/?before=${feed.next}`}
              className="inline-flex min-h-11 items-center self-center rounded-md border border-hairline bg-paper px-5 text-sm font-medium hover:bg-card"
            >
              Show older posts
            </Link>
          ) : feed.posts.length > 0 ? (
            <p className="py-4 text-center text-sm text-secondary">You&apos;re all caught up.</p>
          ) : null}
        </section>
      </div>
    </AppShell>
  );
}

/** The strip pinned above the feed. */
function NextTrip({ trip }: { trip: TripCard }) {
  return (
    <Link
      href={`/trips/${trip.id}`}
      className="group flex items-center gap-4 rounded-xl border border-hairline bg-paper p-3 hover:border-ember/40 sm:p-4"
    >
      <TripStamp trip={trip} className="shrink-0" />
      <span className="min-w-0 flex-1">
        <span className="block text-xs text-secondary">Next up</span>
        <span className="block truncate font-display text-lg leading-tight text-ink group-hover:text-ember-deep sm:text-xl">
          {trip.name}
        </span>
        <span className="block truncate text-sm text-secondary">
          {formatTripDates(trip.start_date, trip.end_date)}
        </span>
      </span>
      <ForwardIcon className="h-4 w-4 shrink-0 text-secondary" />
    </Link>
  );
}

function PeopleToFollow({ people }: { people: DiscoverableProfile[] }) {
  return (
    <SideCard id="people-to-follow" title="People to follow">
      {people.length === 0 ? (
        <p className="text-sm text-secondary">
          No one else is here yet. Share Jettison with a friend who plans trips.
        </p>
      ) : (
        <ul className="flex flex-col divide-y divide-hairline">
          {people.map((person) => (
            <li key={person.id} className="flex items-center gap-3 py-3">
              <Link href={`/profile/${person.handle}`} className="group flex min-w-0 flex-1 items-center gap-3">
                <Avatar id={person.id} name={person.display_name} src={person.avatar_url} />
                <span className="min-w-0">
                  <span className="block truncate text-sm font-medium text-ink group-hover:text-ember-deep">
                    {person.display_name}
                  </span>
                  <span className="block truncate text-xs text-secondary">@{person.handle}</span>
                </span>
              </Link>
              <span className="flex flex-col items-end gap-1">
                <FollowButton
                  profileId={person.id}
                  profileHandle={person.handle}
                  initiallyFollowing={person.isFollowing}
                />
                <BlockLink profileId={person.id} profileHandle={person.handle} initiallyBlocked={false} />
              </span>
            </li>
          ))}
        </ul>
      )}
    </SideCard>
  );
}

function Welcome() {
  return (
    <main className="paper-grain flex flex-1 flex-col items-center justify-center px-6 py-16 text-ink">
      <div className="flex w-full max-w-md flex-col items-center gap-8 text-center">
        <JtsnPostmark size={96} className="-rotate-6" />
        <header className="flex flex-col gap-3">
          <p className="font-display text-2xl">Jettison</p>
          <h1 className="font-display text-4xl leading-tight text-balance sm:text-5xl">
            Group trips, planned together and settled fairly.
          </h1>
          <p className="text-secondary">
            Plan with the people you know, and split the money so no one fronts
            the bill.
          </p>
        </header>
        <Link
          href="/auth/sign-in"
          className="flex h-12 w-full max-w-xs items-center justify-center rounded-md bg-ember-deep font-medium text-paper hover:bg-ember-deep/90"
        >
          Sign in
        </Link>
      </div>
    </main>
  );
}
