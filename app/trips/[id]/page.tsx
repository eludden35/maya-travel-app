import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";

import {
  deleteTripAction,
  leaveTripAction,
  removeTripMemberAction,
} from "@/app/_actions/trips-actions";
import { ReportButton } from "@/app/_components/report-button";
import { ConfirmAction } from "@/app/_components/confirm-action";
import { InvitePanel, type PanelInvite } from "@/app/trips/_components/invite-panel";
import { JoinCard } from "@/app/trips/_components/join-card";
import { JoinRequests } from "@/app/trips/_components/join-requests";
import { PlannerToggle } from "@/app/trips/_components/plan/planner-toggle";
import { TripPlan } from "@/app/trips/_components/plan/trip-plan";
import { TripMoney, TripMoneySkeleton } from "@/app/trips/_components/trip-money";
import { TripItinerary } from "@/app/trips/_components/trip-itinerary";
import { PublicPosts, TabSkeleton, TripPosts } from "@/app/trips/_components/trip-posts";
import { AppShell } from "@/components/jettison/app-shell";
import { Avatar } from "@/components/jettison/avatar";
import { BackIcon, LockIcon } from "@/components/jettison/icons";
import { StateCard } from "@/components/jettison/state-card";
import { PlaceMap } from "@/components/jettison/place-map";
import { TripCover, TripStamp } from "@/components/jettison/trip-cover";
import { Destination } from "@/components/jettison/trip-postcard";
import { cx } from "@/lib/cx";
import { isCurrencyCode } from "@/lib/money";
import { getJoinStanding, listJoinRequests } from "@/lib/join-requests";
import { requireProfileFor } from "@/lib/profiles";
import { formatTripDates, formatTripLength } from "@/lib/trip-dates";
import {
  formatExpiresIn,
  inviteLifetimeDays,
  inviteLinkState,
} from "@/lib/trip-invite-fields";
import {
  canInviteNewAccounts,
  getNewestTripInvite,
  inviteUrl,
  type TripInvite,
} from "@/lib/trip-invites";
import {
  getTripById,
  getTripMembers,
  type Trip,
  type TripMemberWithProfile,
  type TripVisibility,
} from "@/lib/trips";
import { isRecordId } from "@/lib/record-id";

// The trip name stays out of the title: link previews and shared screens
// shouldn't carry it.
export const metadata: Metadata = {
  title: "Trip · Jettison",
};

const VISIBILITY_LABEL: Record<TripVisibility, string> = {
  private: "Private trip",
  unlisted: "Unlisted trip",
  public: "Public trip",
};

const DESTRUCTIVE_BUTTON =
  "h-12 w-full rounded-md border border-error/40 bg-paper px-6 font-medium text-error hover:bg-error/5 sm:w-auto";

const TABS = [
  { id: "plan", label: "Plan" },
  { id: "itinerary", label: "Itinerary" },
  { id: "posts", label: "Posts" },
  { id: "money", label: "Money" },
  { id: "members", label: "Members" },
] as const;
type Tab = (typeof TABS)[number]["id"];

/**
 * A trip's page (Bead tripplanner-718), in the v0 design: a cover and the
 * details, then Itinerary, Posts, Money and Members as tabs (`?tab=`). Only the
 * open tab loads.
 *
 * - Signed out: sign-in first, before anything loads (test plan S2-N2).
 * - Can't see the trip, or it doesn't exist: the same "not found" (S2-N3).
 * - The tabs are for members on every visibility, even on a public trip. A
 *   block between two members doesn't hide names here (§12 Q5).
 * - The organizer edits, invites, removes members and deletes; members leave.
 *   The organizer can't leave (§12 Q4). The Convex functions enforce all of
 *   this; the page only decides which controls to offer.
 * - Trips keep their id in the address. A readable one would put a private
 *   trip's name in links, and make an unlisted trip's guessable.
 */
export default async function TripPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ before?: string | string[]; tab?: string | string[] }>;
}) {
  const { id } = await params;
  const profile = await requireProfileFor(isRecordId(id) ? `/trips/${id}` : "/");

  if (!isRecordId(id)) {
    notFound();
  }
  const trip = await getTripById(id);
  if (!trip) {
    notFound();
  }

  const members = await getTripMembers(trip.id);
  const isMember = members.some((m) => m.profile_id === profile.id);
  const isOrganizer = trip.organizer_id === profile.id;
  // Only the organizer can read a trip's links (tripplanner-2o5.1), and only
  // links from an allow-listed organizer let new accounts in (tripplanner-x6a).
  const [invite, admitsNewAccounts, joinRequests] = isOrganizer
    ? await Promise.all([
        getNewestTripInvite(trip.id),
        canInviteNewAccounts(),
        listJoinRequests(trip.id),
      ])
    : [null, true, []];
  const joinStanding = isMember ? "closed" : await getJoinStanding(trip.id);
  const length = formatTripLength(trip.start_date, trip.end_date);
  const { before, tab: tabParam } = await searchParams;
  // "Show older posts" pages by the oldest post shown so far.
  const postsBefore = typeof before === "string" && isRecordId(before) ? before : null;
  const where =
    trip.place && trip.destination ? (
      <PlaceMap key={trip.destination} place={trip.place} label={trip.destination} className="h-48 sm:h-64" />
    ) : null;
  const tab: Tab = TABS.find(({ id: tabId }) => tabId === tabParam)?.id ?? "plan";

  return (
    <AppShell profile={profile}>
      <div className="mx-auto flex max-w-3xl flex-col gap-4 xl:max-w-4xl">
        <Link
          href={isMember ? "/trips" : "/explore"}
          className="-ml-2 inline-flex min-h-11 items-center gap-1 self-start px-2 text-sm text-secondary hover:text-ink"
        >
          <BackIcon className="h-4 w-4" /> {isMember ? "Your trips" : "Explore"}
        </Link>

        <header className="overflow-hidden rounded-xl border border-hairline bg-paper">
          <div className={cx("relative", trip.cover_url ? "h-44 sm:h-64" : "h-20 sm:h-32")}>
            <TripCover tripId={trip.id} src={trip.cover_url} wide />
            <TripStamp trip={trip} className="absolute top-3 left-3 sm:left-4" />
          </div>
          <div className="flex flex-col gap-1.5 p-4 sm:p-6">
            <div className="flex items-start justify-between gap-3">
              <h1
                className={`min-w-0 font-display leading-tight text-balance break-words text-ink ${
                  trip.name.length > 40 ? "text-2xl sm:text-3xl" : "text-3xl sm:text-4xl"
                }`}
              >
                {trip.name}
              </h1>
              {isOrganizer ? (
                <Link
                  href={`/trips/${trip.id}/edit`}
                  className="inline-flex min-h-11 shrink-0 items-center rounded-md border border-hairline bg-paper px-4 text-sm font-medium text-ink hover:bg-card"
                >
                  Edit trip
                </Link>
              ) : null}
            </div>
            <p className="text-secondary">
              <span className="text-ink">{formatTripDates(trip.start_date, trip.end_date)}</span>
              {length ? <> · {length}</> : null}
            </p>
            <div className="flex flex-wrap gap-x-4 gap-y-1 text-sm text-secondary">
              {trip.destination ? <Destination name={trip.destination} /> : null}
              <p>
                {VISIBILITY_LABEL[trip.visibility]} · {trip.currency}
              </p>
            </div>
            {trip.vibes.length > 0 ? (
              <ul aria-label="Vibes" className="flex flex-wrap gap-2">
                {trip.vibes.map((vibe) => (
                  <li key={vibe} className="rounded-full bg-card px-3 py-1 text-xs text-secondary">
                    {vibe}
                  </li>
                ))}
              </ul>
            ) : null}
            {trip.description ? (
              <p className="mt-2 leading-relaxed break-words whitespace-pre-line text-body">
                {trip.description}
              </p>
            ) : null}
          </div>
        </header>

        {isMember ? (
          <>
            <nav aria-label="Trip sections" className="border-b border-hairline">
              <ul className="flex justify-between gap-3 overflow-x-auto sm:justify-start sm:gap-6">
                {TABS.map(({ id: tabId, label }) => (
                  <li key={tabId}>
                    <Link
                      href={`/trips/${trip.id}?tab=${tabId}`}
                      scroll={false}
                      aria-current={tab === tabId ? "page" : undefined}
                      className={cx(
                        "-mb-px inline-flex min-h-11 items-center border-b-2 whitespace-nowrap",
                        tab === tabId
                          ? "border-ember font-medium text-ink"
                          : "border-transparent text-secondary hover:text-ink",
                      )}
                    >
                      {label}
                      {tabId === "members" && joinRequests.length > 0 ? (
                        <span className="ml-1.5 inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-ember-deep px-1 text-xs text-paper">
                          {joinRequests.length}
                          <span className="sr-only"> asking to join</span>
                        </span>
                      ) : null}
                    </Link>
                  </li>
                ))}
              </ul>
            </nav>

            {tab === "plan" ? where : null}
            {tab === "plan" ? (
              <Suspense key="plan" fallback={<TabSkeleton title="Plan" loading="Loading the plan…" />}>
                <TripPlan tripId={trip.id} />
              </Suspense>
            ) : null}

            {tab === "money" && isCurrencyCode(trip.currency) ? (
              <Suspense key="money" fallback={<TripMoneySkeleton />}>
                <TripMoney
                  tripId={trip.id}
                  currency={trip.currency}
                  viewerId={profile.id}
                  organizerId={trip.organizer_id}
                  members={members}
                />
              </Suspense>
            ) : null}

            {tab === "itinerary" ? (
              <Suspense key="itinerary" fallback={<TabSkeleton title="Itinerary" loading="Loading the itinerary…" />}>
                <TripItinerary tripId={trip.id} startsOn={trip.start_date} />
              </Suspense>
            ) : null}

            {tab === "posts" ? (
              <Suspense key="posts" fallback={<TabSkeleton title="Posts" loading="Loading posts…" />}>
                <TripPosts tripId={trip.id} before={postsBefore} />
              </Suspense>
            ) : null}

            {tab === "members" ? (
              <div className="flex flex-col gap-8">
                <JoinRequests tripId={trip.id} requests={joinRequests} />
                {isOrganizer ? (
                  <InvitePanel
                    tripId={trip.id}
                    tripName={trip.name}
                    invite={invite ? toPanelInvite(invite, new Date()) : null}
                    admitsNewAccounts={admitsNewAccounts}
                  />
                ) : null}
                <Members trip={trip} members={members} viewerId={profile.id} isOrganizer={isOrganizer} />
                <LeaveOrDelete trip={trip} isOrganizer={isOrganizer} />
              </div>
            ) : null}
          </>
        ) : (
          <>
          {where}
          <JoinCard tripId={trip.id} standing={joinStanding} />
          <StateCard
            icon={<LockIcon className="h-8 w-8 text-secondary" />}
            title="The rest is for the people going."
          >
            Only the people on this trip can see who&apos;s going, the plan and the money.
          </StateCard>
          <PublicPosts tripId={trip.id} />
          <div className="self-start">
            <ReportButton target="trip" id={trip.id} what="trip" authorName="The organizer" reported={false} />
          </div>
          </>
        )}
      </div>
    </AppShell>
  );
}

function Members({
  trip,
  members,
  viewerId,
  isOrganizer,
}: {
  trip: Trip;
  members: TripMemberWithProfile[];
  viewerId: string;
  isOrganizer: boolean;
}) {
  return (
    <section aria-labelledby="whos-going" className="flex flex-col gap-3">
      <h2 id="whos-going" className="font-display text-xl text-ink">
        Who&apos;s going <span className="text-secondary tabular-nums">· {members.length}</span>
      </h2>
      {/* Announces the new count after a removal, which takes its row
          (and the dialog that asked) off the page. */}
      <p className="sr-only" aria-live="polite">
        {members.length === 1 ? "1 person is going." : `${members.length} people are going.`}
      </p>
      <ul className="divide-y divide-hairline rounded-xl border border-hairline bg-paper">
        {members.map((member) => (
          <li key={member.profile_id} className="flex min-h-16 items-center gap-3 px-4 py-3">
            <Link
              href={`/profile/${member.handle}`}
              className="group flex min-w-0 flex-1 items-center gap-3"
            >
              <Avatar id={member.profile_id} name={member.display_name} src={member.avatar_url} />
              <span className="flex min-w-0 flex-col">
                <span className="truncate font-medium text-ink group-hover:text-ember-deep">
                  {member.display_name}
                </span>
                <span className="truncate text-xs text-secondary">
                  @{member.handle}
                  {member.profile_id === viewerId ? " · you" : null}
                </span>
              </span>
            </Link>
            {member.role === "organizer" ? (
              <span className="shrink-0 rounded-full bg-ember-soft px-3 py-1 text-xs font-medium text-ink">
                Organizer
              </span>
            ) : isOrganizer ? (
              <>
              <PlannerToggle tripId={trip.id} userId={member.profile_id} name={member.display_name} planner={member.role === "planner"} />
              <ConfirmAction
                action={removeTripMemberAction.bind(null, trip.id, member.profile_id)}
                trigger="Remove"
                triggerAriaLabel={`Remove ${member.display_name}`}
                triggerClassName="shrink-0 h-11 px-3 rounded-md border border-hairline bg-paper text-sm text-secondary hover:text-error"
                title={`Remove ${member.display_name}?`}
                body={`${member.display_name} will stop seeing this trip. If they still have the invite link, make a new one so they can't rejoin with it.`}
                confirmLabel="Remove"
                pendingLabel="Removing…"
              />
              </>
            ) : member.role === "planner" ? (
              <span className="shrink-0 rounded-full bg-card px-3 py-1 text-xs font-medium text-ink">Planner</span>
            ) : null}
          </li>
        ))}
      </ul>
    </section>
  );
}

function LeaveOrDelete({ trip, isOrganizer }: { trip: Trip; isOrganizer: boolean }) {
  return (
    <section
      aria-label={isOrganizer ? "Delete this trip" : "Leave this trip"}
      className="flex flex-col items-start gap-3 border-t border-hairline pt-6"
    >
      {isOrganizer ? (
        <>
          <ConfirmAction
            action={deleteTripAction.bind(null, trip.id)}
            trigger="Delete trip"
            triggerClassName={DESTRUCTIVE_BUTTON}
            title={`Delete ${trip.name}?`}
            body="This removes the trip for everyone in it, along with everything added to it. It can't be undone."
            confirmLabel="Delete trip"
            pendingLabel="Deleting…"
            cancelLabel="Keep trip"
          />
          <p className="text-sm text-secondary">
            You organize this trip, so you stay in it until it&apos;s deleted.
          </p>
        </>
      ) : (
        <ConfirmAction
          action={leaveTripAction.bind(null, trip.id)}
          trigger="Leave trip"
          triggerClassName={DESTRUCTIVE_BUTTON}
          title={`Leave ${trip.name}?`}
          body="You'll stop seeing this trip. To come back, you'll need a new invite."
          confirmLabel="Leave trip"
          pendingLabel="Leaving…"
          cancelLabel="Stay"
        />
      )}
    </section>
  );
}

/** What the invite panel needs; the token only goes out while the link is live. */
function toPanelInvite(invite: TripInvite, now: Date): PanelInvite {
  const state = inviteLinkState(invite, now);
  return {
    id: invite.id,
    state,
    url: state === "live" ? inviteUrl(invite.token) : null,
    expiresIn: formatExpiresIn(invite.expires_at, now),
    uses: invite.uses,
    maxUses: invite.max_uses,
    lifetimeDays: inviteLifetimeDays(invite),
  };
}
