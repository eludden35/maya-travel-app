import { removeMomentAction } from "@/app/_actions/moments-actions";
import { ConfirmAction } from "@/app/_components/confirm-action";
import { MomentForm } from "@/app/trips/_components/moment-form";
import { MoneySheet } from "@/app/trips/_components/money-sheet";
import { PinIcon, PlusIcon } from "@/components/jettison/icons";
import { StateCard } from "@/components/jettison/state-card";
import { DataAccessError } from "@/lib/errors";
import { listMoments, type Moment } from "@/lib/moments";
import { formatMomentDay, formatMomentTime, groupByDay } from "@/lib/moment-days";

/**
 * The Itinerary tab: what's planned, day by day. Members only, and any
 * member can add, change or remove a moment.
 */
export async function TripItinerary({ tripId, startsOn }: { tripId: string; startsOn: string | null }) {
  let moments: Moment[] | null = null;
  try {
    moments = await listMoments(tripId);
  } catch (error) {
    if (!(error instanceof DataAccessError)) throw error;
    console.error(error);
  }
  return (
    <section aria-labelledby="itinerary" className="flex flex-col gap-4">
      <div className="flex items-center justify-between gap-3">
        <h2 id="itinerary" className="font-display text-xl text-ink">
          Itinerary
        </h2>
        <MoneySheet
          title="Add a moment"
          triggerClassName="inline-flex min-h-11 items-center gap-2 rounded-md bg-ember-deep px-4 text-sm font-medium text-paper hover:bg-ember-deep/90"
          trigger={
            <>
              <PlusIcon className="h-4 w-4" /> Add a moment
            </>
          }
        >
          <MomentForm tripId={tripId} moment={null} startsOn={startsOn} />
        </MoneySheet>
      </div>
      {moments === null ? (
        <StateCard tone="problem" title="The itinerary didn't load.">
          Refresh the page to try again.
        </StateCard>
      ) : moments.length === 0 ? (
        <StateCard icon={<PinIcon className="h-8 w-8 text-secondary" />} title="Nothing planned yet.">
          Add the first moment: a flight, a dinner, a trail. Everyone on the trip can add to it.
        </StateCard>
      ) : (
        groupByDay(moments).map(({ day, moments: planned }) => (
          <section key={day ?? "someday"} aria-label={formatMomentDay(day)} className="flex flex-col gap-2">
            <h3 className="text-sm font-medium text-secondary">{formatMomentDay(day)}</h3>
            <ol className="divide-y divide-hairline rounded-xl border border-hairline bg-paper">
              {planned.map((moment) => (
                <li key={moment.id} className="flex flex-wrap items-start gap-x-4 gap-y-1 px-4 py-3">
                  <span className="w-20 shrink-0 pt-0.5 text-sm tabular-nums text-secondary">
                    {moment.time ? formatMomentTime(moment.time) : day ? "Any time" : "Someday"}
                  </span>
                  <div className="min-w-0 flex-1 basis-40">
                    <p className="font-medium wrap-anywhere text-ink">{moment.title}</p>
                    {moment.place ? (
                      <p className="mt-0.5 flex items-center gap-1 text-sm wrap-anywhere text-secondary">
                        <PinIcon className="h-3.5 w-3.5 shrink-0 text-ember" />
                        {moment.place}
                      </p>
                    ) : null}
                    {moment.note ? (
                      <p className="mt-1 text-sm leading-relaxed whitespace-pre-line wrap-anywhere text-body">
                        {moment.note}
                      </p>
                    ) : null}
                  </div>
                  <div className="-my-1 ml-auto flex">
                    <MoneySheet
                      title="Edit moment"
                      trigger="Edit"
                      triggerAriaLabel={`Edit ${moment.title}`}
                      triggerClassName="h-11 rounded-md px-3 text-sm text-secondary hover:bg-card hover:text-ink"
                    >
                      <MomentForm tripId={tripId} moment={moment} startsOn={null} />
                    </MoneySheet>
                    <ConfirmAction
                      action={removeMomentAction.bind(null, tripId, moment.id)}
                      trigger="Remove"
                      triggerAriaLabel={`Remove ${moment.title}`}
                      triggerClassName="h-11 rounded-md px-3 text-sm text-secondary hover:bg-card hover:text-error"
                      title={`Remove ${moment.title}?`}
                      body="It comes off the itinerary for everyone on the trip."
                      confirmLabel="Remove"
                      pendingLabel="Removing…"
                      cancelLabel="Keep it"
                    />
                  </div>
                </li>
              ))}
            </ol>
          </section>
        ))
      )}
    </section>
  );
}
