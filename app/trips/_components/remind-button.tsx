"use client";

import { useState, useTransition } from "react";

import { remindAction } from "@/app/_actions/trip-money-actions";

/** Nudges someone who owes; they get an in-app alert without the amount. */
export function RemindButton({ tripId, profileId, name }: { tripId: string; profileId: string; name: string }) {
  const [said, setSaid] = useState<string | null>(null);
  const [pending, start] = useTransition();
  return (
    <>
      <button
        type="button"
        disabled={pending || said !== null}
        aria-label={`Remind ${name}`}
        onClick={() =>
          start(async () => {
            setSaid(await remindAction(tripId, profileId));
          })
        }
        className="h-11 rounded-md border border-hairline bg-paper text-sm font-medium text-ink hover:bg-card disabled:opacity-60"
      >
        {pending ? "Reminding…" : "Remind"}
      </button>
      <p role="status" className="text-sm text-secondary empty:hidden">
        {said}
      </p>
    </>
  );
}
