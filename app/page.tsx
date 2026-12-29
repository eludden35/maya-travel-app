import Link from "next/link";

import { BlockLink } from "@/app/_components/block-link";
import { FollowButton } from "@/app/_components/follow-button";
import { ModeratorLink } from "@/app/_components/moderator-link";
import { AppShell } from "@/components/jettison/app-shell";
import { Avatar } from "@/components/jettison/avatar";
import { PlusIcon } from "@/components/jettison/icons";
import { JtsnPostmark } from "@/components/jettison/jtsn-stamp";
import {
  ProfileSummary,
  SideCard,
  TravelCard,
} from "@/components/jettison/side-cards";
import { StateCard, Suitcase } from "@/components/jettison/state-card";
import { TripPostcard } from "@/components/jettison/trip-postcard";
import { getBlockedProfileIds } from "@/lib/blocks";
import { getFollowCounts } from "@/lib/follows";
import {
  isSignedIn,
  listDiscoverableProfilesExcluding,
  requireProfile,
  type DiscoverableProfile,
} from "@/lib/profiles";
import { splitTrips, todayIso } from "@/lib/trip-look";
import { listTripCards } from "@/lib/trips";

/** How many trips home shows before "View all". */
const HOME_TRIPS = 4;

/**
 * Home. Signed out: a welcome with sign-in. Signed in: the viewer's next
 * trips as postcards, people to follow, and a side column. The feed of photo
 * posts takes over the main column in phase 2 of the MVP build plan.
 *
 * Signed-in users without a profile go to `/onboarding/handle` first.
 */
export default async function Home() {
  if (!(await isSignedIn())) {
    return <Welcome />;
  }
  const profile = await requireProfile();

  // Blocked ids first: the discover query filters by them.
  const blockedIds = await getBlockedProfileIds();
  const [counts, discoverable, trips] = await Promise.all([
    getFollowCounts(profile.id),
    listDiscoverableProfilesExcluding(profile.id, 6, { excludeIds: blockedIds }),
    listTripCards(),
  ]);
  const { upcoming, past } = splitTrips(trips, todayIso());
  const shown = (upcoming.length > 0 ? upcoming : past).slice(0, HOME_TRIPS);

  return (
    <AppShell
      profile={profile}
      aside={
        <>
          <ProfileSummary profile={profile} trips={trips.length} counts={counts} />
          <PeopleToFollow people={discoverable} />
          <TravelCard />
        </>
      }
    >
      <div className="mx-auto flex max-w-4xl flex-col gap-6">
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
            className="inline-flex min-h-11 items-center gap-2 rounded-md bg-ember px-5 text-sm font-medium text-paper hover:bg-ember/90"
          >
            <PlusIcon className="h-4 w-4" />
            Plan a trip
          </Link>
        </header>

        {profile.is_moderator ? <ModeratorLink /> : null}

        <section aria-labelledby="your-trips" className="flex flex-col gap-3">
          <div className="flex items-baseline justify-between gap-3">
            <h2 id="your-trips" className="font-display text-xl text-ink">
              {upcoming.length > 0 || past.length === 0 ? "Coming up" : "Where you've been"}
            </h2>
            {trips.length > 0 ? (
              <Link
                href="/trips"
                className="text-sm text-ink underline decoration-ember underline-offset-4 hover:text-ember"
              >
                View all trips
              </Link>
            ) : null}
          </div>
          {shown.length === 0 ? (
            <StateCard icon={<Suitcase />} title="Your first trip starts here.">
              Plan one and invite your crew. Trips are private: only the people
              you invite will see it.
            </StateCard>
          ) : (
            <ul className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              {shown.map((trip) => (
                <li key={trip.id}>
                  <TripPostcard trip={trip} />
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </AppShell>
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
                <Avatar id={person.id} name={person.display_name} />
                <span className="min-w-0">
                  <span className="block truncate text-sm font-medium text-ink group-hover:text-ember">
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
          className="flex h-12 w-full max-w-xs items-center justify-center rounded-md bg-ember font-medium text-paper hover:bg-ember/90"
        >
          Sign in
        </Link>
      </div>
    </main>
  );
}
