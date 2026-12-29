import { PlanBoard } from "@/app/trips/_components/plan/plan-board";
import { StateCard } from "@/components/jettison/state-card";
import { DataAccessError } from "@/lib/errors";
import { getBoard } from "@/lib/plan";
import type { Board } from "@/lib/plan-types";

/**
 * The Plan tab: where the group decides the trip together (ADR 0008).
 * Members only; the board keeps itself current once it's on screen.
 */
export async function TripPlan({ tripId }: { tripId: string }) {
  let board: Board | null = null;
  try {
    board = await getBoard(tripId);
  } catch (error) {
    if (!(error instanceof DataAccessError)) throw error;
    console.error(error);
  }
  if (board === null) {
    return (
      <StateCard tone="problem" title="The plan didn't load.">
        Refresh the page to try again.
      </StateCard>
    );
  }
  return <PlanBoard tripId={tripId} initial={board} today={new Date().toISOString().slice(0, 10)} />;
}
