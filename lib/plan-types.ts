import type { FunctionReturnType } from "convex/server";

import type { api } from "@/convex/_generated/api";
import type { AirportInfo } from "@/lib/flights";

/** A trip's plan as `convex/plan.ts` returns it to a member (ADR 0008). */
export type Board = NonNullable<FunctionReturnType<typeof api.plan.board>> & {
  /** Added by the Next server: the airports this trip mentions (lib/plan.ts). */
  airports?: Record<string, AirportInfo>;
};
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
  "planIdea",
  "unplanIdea",
  "setTarget",
  "saveFlight",
  "removeFlight",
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
  invalid_mode: "Pick how you'd get there.",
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
  invalid_airport: "Pick both airports from the list. They can't be the same.",
  invalid_flight_no: "A flight number looks like DL 190.",
  no_destination: "Add where the trip is going first, then ask again.",
  not_set_up: "Suggested ideas aren't switched on for this app yet.",
  nothing_found: "No new ideas came back this time. Try again in a bit.",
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

/** Ways of getting around, in the order they're offered. */
export const MODES = [
  { id: "transit", label: "Public transport", hint: "Train, bus, ferry or metro", example: "Train to Sorrento" },
  { id: "rental", label: "Rental car", hint: "Someone in the group drives", example: "Rental van" },
  { id: "driver", label: "Private driver", hint: "A booked car or shuttle with a driver", example: "Shuttle with a driver" },
  { id: "rideshare", label: "Taxi or rideshare", hint: "Hail it when you need it", example: "Taxis from the airport" },
  { id: "walk", label: "On foot", hint: "Close enough to walk", example: "Walk from the station" },
  { id: "other", label: "Something else", hint: "A boat, bikes, a friend's car", example: "Ferry across" },
] as const;
export type Mode = (typeof MODES)[number]["id"];
export const modeLabel = (mode: string | null): string | null => MODES.find((m) => m.id === mode)?.label ?? null;

/**
 * Whether a ride has room for everyone going. Says who's left over rather
 * than refusing: they can go another way.
 */
export function seatNote(seats: number | null, going: number): string | null {
  if (seats === null) return null;
  if (seats >= going) return `${seats} ${seats === 1 ? "seat" : "seats"}, room for all ${going}`;
  const over = going - seats;
  return `${seats} ${seats === 1 ? "seat" : "seats"} for ${going} people: ${over} will need another way`;
}

/** Whole days from `today` to `date`, both "YYYY-MM-DD". Negative once it's past. */
export function daysUntil(date: string, today: string): number {
  return Math.round((Date.parse(`${date}T00:00:00Z`) - Date.parse(`${today}T00:00:00Z`)) / 86_400_000);
}

/** "today", "tomorrow", "in 5 days", "3 days ago". */
export function dueCopy(date: string, today: string): string {
  const days = daysUntil(date, today);
  if (days === 0) return "today";
  if (days === 1) return "tomorrow";
  if (days === -1) return "yesterday";
  return days > 0 ? `in ${days} days` : `${-days} days ago`;
}

const answeredBy = (decision: Decision, userId: string) =>
  decision.options.some((o) => o.answers.love.includes(userId) || o.answers.fine.includes(userId) || o.answers.no.includes(userId));

/** How many members have answered anything on a decision. */
export function answeredCount(decision: Decision, board: Board): number {
  return board.members.filter((m) => answeredBy(decision, m.id)).length;
}

export type NextStep = {
  kind: "start" | "add_option" | "answer" | "lock" | "wait" | "done" | "idle";
  title: string;
  detail: string;
  /** The button, when there's something to tap. */
  cta: string | null;
  decisionId: string | null;
};

/**
 * The one thing this person should do next, so nobody has to work out where
 * the plan stands. Their own answers come first; planners then get what's
 * ready to lock.
 */
export function nextStep(board: Board, today: string): NextStep {
  const me = board.viewer.id;
  const open = board.decisions.filter((d) => d.status === "open" && d.kind !== "activity");
  const byDue = [...open].sort((a, b) => (a.decide_by ?? "9999").localeCompare(b.decide_by ?? "9999"));
  const due = (d: Decision) => (d.decide_by ? ` Decide by ${shortDay(d.decide_by)}, ${dueCopy(d.decide_by, today)}.` : "");

  const mine = byDue.find((d) => d.options.length > 0 && !answeredBy(d, me));
  if (mine) {
    const n = mine.options.length;
    return {
      kind: "answer",
      title: `Say what you'd like: ${mine.title}`,
      detail: `${n} ${n === 1 ? "option" : "options"} to look at. A tap on each is enough.${due(mine)}`,
      cta: "Have your say",
      decisionId: mine.id,
    };
  }
  const ideas = board.decisions.find((d) => d.kind === "activity");
  const fresh = ideas ? ideas.options.filter((o) => !o.answers.love.includes(me) && !o.answers.fine.includes(me) && !o.answers.no.includes(me)).length : 0;
  if (ideas && fresh > 0) {
    return {
      kind: "answer",
      title: fresh === 1 ? "1 idea to weigh in on" : `${fresh} ideas to weigh in on`,
      detail: "Swipe through the things to do. In, maybe or skip: nobody has to go to everything.",
      cta: "See the ideas",
      decisionId: ideas.id,
    };
  }
  const target = board.flights.target;
  if (target && !board.flights.rows.some((row: { user_id: string; direction: string }) => row.user_id === me && row.direction === "arrive")) {
    return {
      kind: "answer",
      title: "Add your flight",
      detail: `Aim to land at ${target.airport}${target.arrive_date ? ` on ${shortDay(target.arrive_date)}` : ""}. Not flying? Say so and you're done.`,
      cta: "Go to flights",
      decisionId: "flights",
    };
  }
  if (board.viewer.can_lock) {
    const ready = byDue.find(
      (d) => d.suggested_option_id !== null && (answeredCount(d, board) === board.members.length || (d.decide_by !== null && daysUntil(d.decide_by, today) <= 0)),
    );
    if (ready) {
      const pick = ready.options.find((o) => o.id === ready.suggested_option_id);
      return {
        kind: "lock",
        title: `Ready to lock: ${ready.title}`,
        detail:
          answeredCount(ready, board) === board.members.length
            ? `Everyone has answered. ${pick?.title ?? "One option"} is leading.`
            : `The decide-by date has come. ${pick?.title ?? "One option"} is leading.`,
        cta: "Review and lock",
        decisionId: ready.id,
      };
    }
  }
  const bare = byDue.find((d) => d.options.length === 0);
  if (bare) {
    return {
      kind: "add_option",
      title: `Add the first option: ${bare.title}`,
      detail: `Paste a link or type a name. Anyone on the trip can add one.${due(bare)}`,
      cta: "Add the first one",
      decisionId: bare.id,
    };
  }
  if (open.length > 0) {
    const waiting = open[0]!;
    const left = board.members.length - answeredCount(waiting, board);
    return {
      kind: "wait",
      title: "You're caught up",
      detail:
        left > 0
          ? `Waiting on ${left} ${left === 1 ? "person" : "people"} for ${waiting.title}.${due(waiting)}`
          : `${waiting.title} is waiting on the organizer or a planner to lock it.`,
      cta: null,
      decisionId: waiting.id,
    };
  }
  if (board.decisions.some((d) => d.status === "decided" || d.kind === "activity")) {
    if (!board.decisions.some((d) => d.status === "decided")) {
      return { kind: "wait", title: "You're caught up", detail: "Add an idea whenever one comes to you.", cta: null, decisionId: null };
    }
    return { kind: "done", title: "Everything is decided", detail: "The plan is set. Anyone can still do their own thing.", cta: null, decisionId: null };
  }
  return board.viewer.can_lock
    ? { kind: "start", title: "Start with where to stay", detail: "Open a decision, add a few places, and let everyone weigh in.", cta: null, decisionId: null }
    : { kind: "idle", title: "Nothing to decide yet", detail: "When the organizer or a planner opens a decision, it shows up here.", cta: null, decisionId: null };
}

/** How far along one part of the plan is. */
export function areaProgress(board: Board, kind: Decision["kind"] | "flights"): { done: number; total: number } {
  if (kind === "flights") {
    // Counted once planners have suggested an arrival or anyone has added a flight.
    const rows: { user_id: string; direction: string }[] = board.flights.rows;
    const said = new Set(rows.filter((row) => row.direction === "arrive").map((row) => row.user_id));
    return { done: said.size, total: board.flights.target || rows.length > 0 ? board.members.length : 0 };
  }
  if (kind === "activity") {
    // Ideas aren't locked; the ring is how many of them this person has weighed in on.
    const ideas = board.decisions.find((d) => d.kind === "activity")?.options ?? [];
    const me = board.viewer.id;
    return { done: ideas.filter((o) => o.answers.love.includes(me) || o.answers.fine.includes(me) || o.answers.no.includes(me)).length, total: ideas.length };
  }
  const decisions = board.decisions.filter((d) => d.kind === kind);
  return { done: decisions.filter((d) => d.status === "decided").length, total: decisions.length };
}

/** Of the decisions with something to answer, how many this person has answered. */
export function myProgress(board: Board): { done: number; total: number } {
  const asked = board.decisions.filter((d) => d.kind !== "activity" && d.options.length > 0);
  return { done: asked.filter((d) => d.status === "decided" || answeredBy(d, board.viewer.id)).length, total: asked.length };
}

/** People going with a locked decision: everyone who hasn't stepped out. */
export function goingCount(board: Board, decision: Decision): number {
  return Math.max(1, board.members.length - decision.out.length);
}
