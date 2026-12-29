import Link from "next/link";

import { AvatarStack } from "@/components/jettison/avatar";
import {
  CardIcon,
  ForwardIcon,
  GlobeIcon,
  LinkOnlyIcon,
  LockIcon,
  NoteIcon,
  PinIcon,
} from "@/components/jettison/icons";
import { PublicTripStamp } from "@/components/jettison/jtsn-stamp";
import { TripCover, TripStamp } from "@/components/jettison/trip-cover";
import { formatTripDates } from "@/lib/trip-dates";
import type { TripCard, TripVisibility } from "@/lib/trips";

const people = (count: number) => (count === 1 ? "1 member" : `${count} members`);

/** The tall postcard: cover, stamp, name, dates and who's going. */
export function TripPostcard({ trip }: { trip: TripCard }) {
  return (
    <Link
      href={`/trips/${trip.id}`}
      className="group block h-full overflow-hidden rounded-xl border border-hairline bg-paper shadow-[0_1px_0_rgb(122_95_60/0.05),0_8px_24px_-12px_rgb(122_95_60/0.18)] transition-colors hover:border-ember/40"
    >
      <div className="relative aspect-[4/3] bg-card">
        <TripCover tripId={trip.id} src={trip.cover_url} />
        <TripStamp trip={trip} className="absolute top-3 left-3" />
        {trip.visibility === "public" ? (
          <PublicTripStamp className="absolute top-3 right-3 h-14 w-14 -rotate-6 opacity-90" />
        ) : null}
      </div>
      <div className="flex flex-col gap-1 p-4">
        <h3 className="font-display text-xl leading-tight text-balance wrap-anywhere text-ink">
          {trip.name}
        </h3>
        <p className="text-sm text-secondary">
          {formatTripDates(trip.start_date, trip.end_date)}
        </p>
        {trip.destination ? <Destination name={trip.destination} /> : null}
        <div className="mt-2 flex items-center justify-between gap-3">
          <Faces trip={trip} />
          <span className="text-xs text-secondary">{people(trip.memberCount)}</span>
        </div>
      </div>
    </Link>
  );
}

/** The wide card on "Your trips", with what's inside. */
export function TripRow({ trip }: { trip: TripCard }) {
  return (
    <Link
      href={`/trips/${trip.id}`}
      className="group block h-full rounded-xl border border-hairline bg-paper p-3 transition-all hover:border-ember/40 hover:shadow-[0_8px_24px_-16px_rgb(122_95_60/0.35)] sm:p-4"
    >
      <div className="flex gap-3 sm:gap-4">
        <div className="relative h-28 w-28 shrink-0 overflow-hidden rounded-lg bg-card sm:h-32 sm:w-32">
          <TripCover tripId={trip.id} src={trip.cover_url} />
          <TripStamp trip={trip} className="absolute top-2 left-2" />
        </div>
        <div className="flex min-w-0 flex-1 flex-col">
          <div className="flex items-start justify-between gap-2">
            <VisibilityBadge visibility={trip.visibility} />
            <ForwardIcon className="h-5 w-5 shrink-0 text-secondary transition-colors group-hover:text-ember" />
          </div>
          <h3 className="mt-1.5 line-clamp-2 font-display text-lg leading-tight wrap-anywhere text-ink sm:text-xl">
            {trip.name}
          </h3>
          <p className="mt-0.5 text-sm text-secondary">
            {formatTripDates(trip.start_date, trip.end_date)}
          </p>
          <div className="mt-auto flex items-center gap-2 pt-2">
            <Faces trip={trip} />
            <span className="text-xs text-secondary">{people(trip.memberCount)}</span>
          </div>
        </div>
      </div>
      {trip.postCount !== null && trip.expenseCount !== null ? (
        <dl className="mt-3 grid grid-cols-2 gap-2">
          <Inside icon={<NoteIcon className="h-4 w-4" />} label="Posts" count={trip.postCount} one="post" many="posts" />
          <Inside icon={<CardIcon className="h-4 w-4" />} label="Money" count={trip.expenseCount} one="expense" many="expenses" />
        </dl>
      ) : null}
    </Link>
  );
}

const VISIBILITY: Record<TripVisibility, { label: string; icon: typeof LockIcon }> = {
  private: { label: "Private", icon: LockIcon },
  unlisted: { label: "Unlisted", icon: LinkOnlyIcon },
  public: { label: "Public", icon: GlobeIcon },
};

export function VisibilityBadge({ visibility }: { visibility: TripVisibility }) {
  const { label, icon: Icon } = VISIBILITY[visibility];
  return (
    <span className="inline-flex items-center gap-1 rounded-full bg-paper/80 px-2 py-0.5 text-xs font-medium text-secondary ring-1 ring-hairline">
      <Icon className="h-3 w-3 text-ember" />
      {label}
    </span>
  );
}

export function Destination({ name }: { name: string }) {
  return (
    <p className="flex min-w-0 items-center gap-1 text-sm text-secondary">
      <PinIcon className="h-3.5 w-3.5 shrink-0 text-ember" />
      <span className="truncate">{name}</span>
    </p>
  );
}

function Faces({ trip }: { trip: TripCard }) {
  return (
    <AvatarStack
      people={trip.faces.map((face) => ({
        id: face.profile_id,
        name: face.display_name,
        src: face.avatar_url,
      }))}
      total={trip.faces.length > 0 ? trip.memberCount : 0}
    />
  );
}

function Inside({
  icon,
  label,
  count,
  one,
  many,
}: {
  icon: React.ReactNode;
  label: string;
  count: number;
  one: string;
  many: string;
}) {
  // Counts stop at 100 (convex/trips.ts).
  const shown = count >= 100 ? "100+" : String(count);
  return (
    <div className="flex items-center gap-2 rounded-lg bg-card/60 px-3 py-2">
      <span className="shrink-0 text-ember">{icon}</span>
      <div className="min-w-0">
        <dt className="text-xs leading-none text-secondary">{label}</dt>
        <dd className="mt-1 text-xs text-ink">
          {shown} {count === 1 ? one : many}
        </dd>
      </div>
    </div>
  );
}
