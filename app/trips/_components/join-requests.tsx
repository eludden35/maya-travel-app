import Link from "next/link";

import { decideJoinRequestAction } from "@/app/_actions/join-requests-actions";
import { ConfirmAction } from "@/app/_components/confirm-action";
import { Avatar } from "@/components/jettison/avatar";
import type { JoinRequest } from "@/lib/join-requests";

/** People waiting for the organizer's answer. */
export function JoinRequests({ tripId, requests }: { tripId: string; requests: JoinRequest[] }) {
  if (requests.length === 0) return null;
  return (
    <section aria-labelledby="join-requests" className="flex flex-col gap-3">
      <h2 id="join-requests" className="font-display text-xl text-ink">
        Asking to join <span className="text-secondary tabular-nums">· {requests.length}</span>
      </h2>
      <ul className="divide-y divide-hairline rounded-xl border border-ember/40 bg-paper">
        {requests.map((request) => (
          <li key={request.id} className="flex flex-col gap-3 px-4 py-4">
            <Link href={`/profile/${request.handle}`} className="group flex min-h-11 items-center gap-3">
              <Avatar id={request.profile_id} name={request.display_name} src={request.avatar_url} />
              <span className="min-w-0">
                <span className="block truncate font-medium text-ink group-hover:text-ember-deep">
                  {request.display_name}
                </span>
                <span className="block truncate text-xs text-secondary">@{request.handle}</span>
              </span>
            </Link>
            {request.note ? (
              <p className="border-l-2 border-ember/50 pl-3 text-sm whitespace-pre-line wrap-anywhere">
                {request.note}
              </p>
            ) : null}
            <div className="grid grid-cols-2 gap-3 sm:flex">
              <ConfirmAction
                action={decideJoinRequestAction.bind(null, tripId, request.id, false)}
                trigger="Decline"
                triggerAriaLabel={`Decline ${request.display_name}`}
                triggerClassName="h-11 rounded-md border border-hairline bg-paper px-5 text-sm font-medium text-ink hover:bg-card"
                title={`Decline ${request.display_name}?`}
                body="They'll see it on the trip's page. They can ask again in a week."
                confirmLabel="Decline"
                pendingLabel="Declining…"
              />
              <ConfirmAction
                action={decideJoinRequestAction.bind(null, tripId, request.id, true)}
                trigger="Accept"
                triggerAriaLabel={`Accept ${request.display_name}`}
                triggerClassName="h-11 rounded-md bg-ember-deep px-5 text-sm font-medium text-paper hover:bg-ember-deep/90"
                title={`Add ${request.display_name} to the trip?`}
                body="They'll see everything on it: who's going, the itinerary, every post and the money."
                confirmLabel="Add to trip"
                pendingLabel="Adding…"
                tone="calm"
              />
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}
