import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { BlockLink } from "@/app/_components/block-link";
import { FollowButton } from "@/app/_components/follow-button";
import { MuteButton } from "@/app/_components/mute-button";
import { ReportButton } from "@/app/_components/report-button";
import { AppShell } from "@/components/jettison/app-shell";
import { Avatar } from "@/components/jettison/avatar";
import { FeedPost } from "@/components/jettison/feed-post";
import { PhotoIcon } from "@/components/jettison/icons";
import { JtsnPostmark } from "@/components/jettison/jtsn-stamp";
import { Stats } from "@/components/jettison/side-cards";
import { StateCard, Suitcase } from "@/components/jettison/state-card";
import { TripPostcard } from "@/components/jettison/trip-postcard";
import { listProfilePosts } from "@/lib/posts";
import { getProfileByHandle, requireProfileFor } from "@/lib/profiles";
import { splitTrips, todayIso } from "@/lib/trip-look";
import { listProfileTrips } from "@/lib/trips";

export const metadata: Metadata = {
  title: "Profile · Jettison",
};

const HANDLE = /^[a-z0-9_]{3,30}$/i;

/**
 * Someone's profile (v0 design): who they are, follow, and the trips the
 * viewer may see. That's the trips they share, plus public trips this person
 * organizes, and the posts they share with the viewer. On your own profile,
 * all of yours.
 *
 * No such handle and "they blocked you" are the same "not found", so a block
 * is never revealed. If you blocked them you still get the page, to unblock.
 */
export default async function ProfilePage({ params }: { params: Promise<{ handle: string }> }) {
  const { handle } = await params;
  const known = HANDLE.test(handle);
  const viewer = await requireProfileFor(known ? `/profile/${handle}` : "/");
  const person = known ? await getProfileByHandle(handle) : null;
  if (!person) notFound();

  const { isSelf, isFollowing, followsYou, isBlocking, isMuting, reportedByMe } = person.relation;
  const [theirTrips, posts] = await Promise.all([
    listProfileTrips(person.id),
    listProfilePosts(person.id),
  ]);
  const { upcoming, past } = splitTrips(theirTrips, todayIso());
  const trips = [...upcoming, ...past];

  return (
    <AppShell profile={viewer}>
      <div className="mx-auto flex max-w-3xl flex-col gap-8 xl:max-w-5xl">
        <section
          aria-label="About"
          className="relative overflow-hidden rounded-xl border border-hairline bg-paper p-4 sm:p-6"
        >
          <JtsnPostmark
            size={88}
            className="absolute -top-3 -right-3 hidden -rotate-12 opacity-50 sm:block"
          />
          <div className="flex items-start gap-4 sm:gap-5">
            <Avatar id={person.id} name={person.display_name} src={person.avatar_url} size="xl" />
            <div className="min-w-0 flex-1">
              <h1 className="font-display text-2xl leading-tight wrap-anywhere text-ink sm:text-3xl">
                {person.display_name}
              </h1>
              <p className="text-sm wrap-anywhere text-secondary">
                @{person.handle}
                {followsYou && !isSelf ? " · follows you" : null}
              </p>
              {person.bio ? (
                <p className="mt-3 max-w-md leading-relaxed break-words whitespace-pre-line text-body">
                  {person.bio}
                </p>
              ) : null}
            </div>
          </div>
          <Stats
            trips={trips.length}
            followers={person.followers}
            following={person.following}
            className="mt-5 sm:max-w-sm"
          />
          <div className="mt-5 flex flex-wrap items-center gap-x-2 gap-y-2">
            {isSelf ? (
              <Link
                href="/settings/profile"
                className="inline-flex min-h-11 items-center rounded-md border border-hairline bg-paper px-5 text-sm font-medium text-ink hover:bg-card"
              >
                Edit profile
              </Link>
            ) : (
              <>
                {isBlocking ? null : (
                  <FollowButton
                    profileId={person.id}
                    profileHandle={person.handle}
                    initiallyFollowing={isFollowing}
                  />
                )}
                {isBlocking ? null : (
                  <Link
                    href={`/messages/${person.handle}`}
                    className="inline-flex h-11 items-center rounded-md border border-hairline bg-paper px-5 text-sm font-medium text-ink hover:bg-card"
                  >
                    Message
                  </Link>
                )}
                <MuteButton profileId={person.id} name={person.display_name} initiallyMuted={isMuting} />
                <BlockLink
                  profileId={person.id}
                  profileHandle={person.handle}
                  initiallyBlocked={isBlocking}
                  button
                />
                <ReportButton
                  target="profile"
                  id={person.id}
                  what="profile"
                  authorName={person.display_name}
                  reported={reportedByMe}
                />
              </>
            )}
          </div>
        </section>

        <section aria-labelledby="profile-trips" className="flex flex-col gap-3">
          <h2 id="profile-trips" className="font-display text-xl text-ink">
            {isSelf ? "Your trips" : "Trips"}
          </h2>
          {trips.length === 0 ? (
            <StateCard icon={<Suitcase />} title={isSelf ? "No trips yet." : "No trips to show."}>
              {isSelf
                ? "The trips you plan or join show up here."
                : "You'll see trips you're both on, and any public ones they organize."}
            </StateCard>
          ) : (
            <ul className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
              {trips.map((trip) => (
                <li key={trip.id}>
                  <TripPostcard trip={trip} />
                </li>
              ))}
            </ul>
          )}
        </section>

        <section aria-labelledby="profile-posts" className="flex flex-col gap-3">
          <h2 id="profile-posts" className="font-display text-xl text-ink">
            {isSelf ? "Your posts" : "Posts"}
          </h2>
          {posts.length === 0 ? (
            <StateCard icon={<PhotoIcon className="h-8 w-8 text-secondary" />} title="No posts to show.">
              {isSelf
                ? "Write a postcard from a trip and it shows up here."
                : "You'll see what they share with you, their followers or everyone."}
            </StateCard>
          ) : (
            <ul className="grid grid-cols-1 items-start gap-4 sm:grid-cols-2">
              {posts.map((post) => (
                <li key={post.id}>
                  <FeedPost post={post} />
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </AppShell>
  );
}
