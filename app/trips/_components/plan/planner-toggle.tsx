"use client";

import { useTransition } from "react";

import { setPlannerAction } from "@/app/_actions/plan-actions";
import { cx } from "@/lib/cx";

/** The organizer lets a member help run the plan: planners open and lock decisions. */
export function PlannerToggle({ tripId, userId, name, planner }: { tripId: string; userId: string; name: string; planner: boolean }) {
  const [pending, start] = useTransition();
  return (
    <button
      type="button"
      aria-pressed={planner}
      aria-label={planner ? `Planner: ${name}. Tap to take it back.` : `Make planner: ${name}`}
      disabled={pending}
      onClick={() => start(() => setPlannerAction(tripId, userId, !planner))}
      className={cx(
        "h-11 shrink-0 rounded-md border px-3 text-sm disabled:opacity-60",
        planner ? "border-ink bg-ink text-paper" : "border-hairline bg-paper text-secondary hover:text-ink",
      )}
    >
      {planner ? "Planner" : "Make planner"}
    </button>
  );
}
