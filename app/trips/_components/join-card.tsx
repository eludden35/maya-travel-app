"use client";

import { useActionState, useId } from "react";

import {
  askToJoinAction,
  withdrawJoinRequestAction,
  type JoinFormState,
} from "@/app/_actions/join-requests-actions";
import type { JoinStanding } from "@/lib/join-requests";

/** What someone who isn't on a public trip can do about it. */
export function JoinCard({ tripId, standing }: { tripId: string; standing: JoinStanding }) {
  const [asked, ask, asking] = useActionState(askToJoinAction.bind(null, tripId), { error: null });
  const [withdrawn, withdraw, withdrawing] = useActionState(
    () => withdrawJoinRequestAction(tripId),
    { error: null } satisfies JoinFormState as JoinFormState,
  );
  const id = useId();
  if (standing === "closed") return null;
  const error = asked.error ?? withdrawn.error;

  return (
    <section aria-labelledby={`${id}-title`} className="flex flex-col gap-3 rounded-xl border border-hairline bg-paper p-5 sm:p-6">
      <h2 id={`${id}-title`} className="font-display text-xl text-ink">
        {standing === "open"
          ? "You asked to join."
          : standing === "declined"
            ? "Not this time."
            : "Want to come along?"}
      </h2>
      {standing === "open" ? (
        <form action={withdraw} className="flex flex-col items-start gap-3">
          <p className="text-sm text-secondary">You&apos;ll get a notification if the organizer says yes.</p>
          <button
            type="submit"
            disabled={withdrawing}
            className="h-11 rounded-md border border-hairline bg-paper px-5 text-sm font-medium text-ink hover:bg-card disabled:opacity-60"
          >
            {withdrawing ? "Taking it back…" : "Take back the request"}
          </button>
        </form>
      ) : standing === "declined" ? (
        <p className="text-sm text-secondary">The organizer said no. You can ask again in a week.</p>
      ) : (
        <form action={ask} className="flex flex-col gap-3">
          <label htmlFor={`${id}-note`} className="text-sm text-secondary">
            Say hello to the organizer <span className="text-xs">(optional)</span>
          </label>
          <textarea
            id={`${id}-note`}
            name="note"
            rows={2}
            maxLength={300}
            className="rounded-md border border-hairline bg-paper p-3 leading-relaxed text-ink focus-visible:outline-2 focus-visible:outline-ember"
          />
          <button
            type="submit"
            disabled={asking}
            className="h-12 rounded-md bg-ember-deep px-6 font-medium text-paper hover:bg-ember-deep/90 disabled:opacity-60 sm:self-start"
          >
            {asking ? "Asking…" : "Ask to join"}
          </button>
        </form>
      )}
      {error ? (
        <p role="alert" className="text-sm text-error">
          {error}
        </p>
      ) : null}
    </section>
  );
}
