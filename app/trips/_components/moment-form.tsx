"use client";

import { useActionState, useEffect, useId, useState, type ReactNode } from "react";

import { saveMomentAction, type MomentFormState } from "@/app/_actions/moments-actions";
import { useFinishSheet } from "@/app/trips/_components/money-sheet";
import type { Moment } from "@/lib/moments";

const FIELD =
  "w-full min-w-0 rounded-md border border-hairline bg-paper px-3 text-ink focus-visible:outline-2 focus-visible:outline-ember";

/** Add a moment to the itinerary or change one. Lives inside a sheet. */
export function MomentForm({
  tripId,
  moment,
  startsOn,
}: {
  tripId: string;
  moment: Moment | null;
  /** Where the date picker opens on a new moment. */
  startsOn: string | null;
}) {
  const [state, formAction, pending] = useActionState(
    saveMomentAction.bind(null, tripId, moment?.id ?? null),
    { error: null, saved: 0 } satisfies MomentFormState as MomentFormState,
  );
  // Controlled, so a refused save keeps what was typed.
  const [values, setValues] = useState({
    title: moment?.title ?? "",
    date: moment?.date ?? startsOn ?? "",
    time: moment?.time ?? "",
    place: moment?.place ?? "",
    note: moment?.note ?? "",
  });
  const finish = useFinishSheet();
  const id = useId();
  useEffect(() => {
    if (state.saved > 0) finish(moment ? "Moment saved." : "Added to the itinerary.");
  }, [state.saved, finish, moment]);

  const field = (name: keyof typeof values) => ({
    id: `${id}-${name}`,
    name,
    value: values[name],
    onChange: (event: { target: { value: string } }) =>
      setValues((current) => ({ ...current, [name]: event.target.value })),
  });
  const problem = (name: NonNullable<MomentFormState["error"]>["field"]): ReactNode =>
    state.error?.field === name ? (
      <span role="alert" className="text-sm text-error">
        {state.error.message}
      </span>
    ) : null;

  return (
    <form action={formAction} noValidate className="flex flex-col gap-5 px-6 pt-5 pb-6">
      <label className="flex flex-col gap-1.5 text-sm font-medium text-ink">
        What&apos;s happening?
        <input
          {...field("title")}
          type="text"
          maxLength={80}
          autoComplete="off"
          placeholder="Dinner at Da Adolfo"
          className={`h-12 font-normal ${FIELD}`}
        />
        {problem("title")}
      </label>
      <div className="flex flex-col gap-1.5">
        <div className="grid grid-cols-2 gap-3">
          <label className="flex min-w-0 flex-col gap-1.5 text-sm font-medium text-ink">
            Day
            <input {...field("date")} type="date" className={`h-12 font-normal ${FIELD}`} />
          </label>
          <label className="flex min-w-0 flex-col gap-1.5 text-sm font-medium text-ink">
            Time
            <input {...field("time")} type="time" className={`h-12 font-normal ${FIELD}`} />
          </label>
        </div>
        {problem("when") ?? (
          <p className="text-xs text-secondary">Leave these blank if it isn&apos;t settled.</p>
        )}
      </div>
      <label className="flex flex-col gap-1.5 text-sm font-medium text-ink">
        Place
        <input {...field("place")} type="text" maxLength={80} autoComplete="off" className={`h-12 font-normal ${FIELD}`} />
        {problem("place")}
      </label>
      <label className="flex flex-col gap-1.5 text-sm font-medium text-ink">
        Note
        <textarea {...field("note")} rows={3} maxLength={500} className={`py-2 font-normal leading-relaxed ${FIELD}`} />
        {problem("note")}
      </label>
      {problem(null)}
      <button
        type="submit"
        disabled={pending}
        className="h-12 rounded-md bg-ember-deep font-medium text-paper hover:bg-ember-deep/90 disabled:opacity-60"
      >
        {pending ? "Saving…" : moment ? "Save changes" : "Add to itinerary"}
      </button>
    </form>
  );
}
