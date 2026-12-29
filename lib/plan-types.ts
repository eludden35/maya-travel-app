import type { FunctionReturnType } from "convex/server";

import type { api } from "@/convex/_generated/api";

/** A trip's plan as `convex/plan.ts` returns it to a member (ADR 0008). */
export type Board = NonNullable<FunctionReturnType<typeof api.plan.board>>;
export type Decision = Board["decisions"][number];
export type PlanOption = Decision["options"][number];
export type PlanMember = Board["members"][number];
export type Level = "love" | "fine" | "no";

export const PLAN_OPS = [
  "createDecision",
  "updateDecision",
  "removeDecision",
  "addOption",
  "updateOption",
  "removeOption",
  "answer",
  "lock",
  "reopen",
  "setOut",
  "splitCost",
] as const;
export type PlanOp = (typeof PLAN_OPS)[number];

export type PlanResult = { status: string; id: string | null; board: Board | null };

/** What to tell someone when the server says no. */
const COPY: Record<string, string> = {
  unauthorized: "Your session ended. Sign in again to keep planning.",
  not_found: "That isn't on this trip anymore. Refresh to see the latest plan.",
  forbidden: "Only the organizer and planners can do that.",
  invalid_title: "Give it a name: one line, up to 80 characters.",
  invalid_dates: "Check the dates: the end can't be before the start.",
  invalid_url: "That link doesn't look right. Paste the full address, starting with https://.",
  invalid_price: "Enter the price as a number, like 420 or 420.50.",
  invalid_note: "Keep the note under 500 characters.",
  invalid_place: "Keep the place to one line, up to 80 characters.",
  invalid_seats: "Seats should be a whole number from 1 to 60.",
  invalid_time: "Pick a day to go with the time.",
  not_a_member: "That person isn't on this trip.",
  too_many: "This has as many as it can hold. Remove one to add another.",
  rate_limited: "That's a lot at once. Give it a minute and try again.",
  option_not_found: "That option was removed. Pick another.",
  locked_in: "That option is locked in. Reopen the decision to remove it.",
  not_decided: "Lock the decision first.",
  no_price: "Add a price to the chosen option first.",
  already_split: "This cost is already on the Money tab.",
  not_going: "You're doing your own thing here, so someone going should split it.",
  unknown: "Something went wrong. Please try again.",
};

export const planCopy = (status: string): string => COPY[status] ?? COPY.unknown!;

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/**
 * "Jun 9" from "2027-06-09". Built by hand, not with `Intl`: the server and
 * the browser must print the same characters, and their range formats differ.
 */
export function shortDay(date: string): string {
  return `${MONTHS[Number(date.slice(5, 7)) - 1] ?? ""} ${Number(date.slice(8, 10))}`;
}

/** "Jun 10 – 17", "Jun 28 – Jul 2", "From Jun 10", or `null` with no dates. */
export function dayRange(start: string | null, end: string | null): string | null {
  if (start && end) {
    if (start === end) return shortDay(start);
    return start.slice(0, 7) === end.slice(0, 7) ? `${shortDay(start)} – ${Number(end.slice(8, 10))}` : `${shortDay(start)} – ${shortDay(end)}`;
  }
  return start ? `From ${shortDay(start)}` : end ? `Until ${shortDay(end)}` : null;
}

/** People going with a locked decision: everyone who hasn't stepped out. */
export function goingCount(board: Board, decision: Decision): number {
  return Math.max(1, board.members.length - decision.out.length);
}
