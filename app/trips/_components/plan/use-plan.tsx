"use client";

import { MotionConfig } from "motion/react";
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";

import { planAction } from "@/app/_actions/plan-actions";
import { usePolling } from "@/components/jettison/use-polling";
import { isCurrencyCode, type CurrencyCode } from "@/lib/money";
import { planCopy, type Board, type Level, type PlanOp, type PlanResult } from "@/lib/plan-types";

/** How often an open Plan tab asks for other people's changes. */
const POLL_MS = 2500;

type Plan = {
  tripId: string;
  board: Board;
  /** The day this page was made, "YYYY-MM-DD", for "in 3 days". */
  today: string;
  currency: CurrencyCode;
  /** One write. A refusal is shown as a notice; the result says which. */
  act: (op: PlanOp, args: Record<string, unknown>) => Promise<PlanResult>;
  /** Run something else that changes the plan, and show what it returns. */
  run: <T extends PlanResult>(work: () => Promise<T>) => Promise<T>;
  /** A short message at the bottom of the screen. */
  say: (message: string) => void;
  /** The viewer's answer on an option, shown at once. */
  answer: (optionId: string, level: Level | null) => void;
  /** A decision locked while this screen was open, for the celebration. */
  justLocked: { title: string; choice: string } | null;
  dismissLocked: () => void;
  /** The decision that's unfolded; one at a time. */
  openId: string | null;
  setOpenId: (id: string | null) => void;
};

const PlanContext = createContext<Plan | null>(null);

export function usePlan(): Plan {
  const plan = useContext(PlanContext);
  if (plan === null) throw new Error("usePlan needs a PlanProvider above it");
  return plan;
}

/** The board with the viewer's answer on one option changed, before the server says so. */
function withAnswer(board: Board, optionId: string, level: Level | null): Board {
  const me = board.viewer.id;
  return {
    ...board,
    decisions: board.decisions.map((decision) => ({
      ...decision,
      options: decision.options.map((option) => {
        if (option.id !== optionId) return option;
        const without = (ids: string[]) => ids.filter((id) => id !== me);
        const answers = { love: without(option.answers.love), fine: without(option.answers.fine), no: without(option.answers.no) };
        if (level) answers[level] = [...answers[level], me];
        return { ...option, answers };
      }),
    })),
  };
}

/**
 * Holds a trip's plan for the Plan tab: applies the viewer's own changes at
 * once, and picks up everyone else's every few seconds while the tab is
 * visible (ADR 0008).
 */
export function PlanProvider({ tripId, initial, today, children }: { tripId: string; initial: Board; today: string; children: ReactNode }) {
  const [board, setBoard] = useState(initial);
  const [notice, setNotice] = useState<string | null>(null);
  const [justLocked, setJustLocked] = useState<Plan["justLocked"]>(null);
  // Start on the first decision still open, so the next thing to do is on screen.
  const [openId, setOpenId] = useState<string | null>(
    () => initial.decisions.find((d) => d.status === "open" && d.kind !== "activity")?.id ?? null,
  );
  const shown = useRef(JSON.stringify(initial));
  const writes = useRef(0);
  const lastWrite = useRef(0);
  const statuses = useRef(new Map(initial.decisions.map((d) => [d.id, d.status])));

  const show = useCallback((next: Board) => {
    const text = JSON.stringify(next);
    if (text === shown.current) return;
    shown.current = text;
    for (const decision of next.decisions) {
      if (decision.status === "decided" && statuses.current.get(decision.id) === "open") {
        const choice = decision.options.find((o) => o.id === decision.chosen_option_id);
        setJustLocked({ title: decision.title, choice: choice?.title ?? "" });
      }
    }
    statuses.current = new Map(next.decisions.map((d) => [d.id, d.status]));
    setBoard(next);
  }, []);

  const refresh = usePolling(async (signal) => {
    const asked = Date.now();
    const response = await fetch(`/api/plan/${tripId}`, { signal, cache: "no-store" });
    if (!response.ok) return;
    const next = (await response.json()) as Board | null;
    // An answer older than our own last write would undo it on screen.
    if (next && writes.current === 0 && asked > lastWrite.current) show(next);
  }, POLL_MS);

  const run = useCallback(
    async <T extends PlanResult>(work: () => Promise<T>): Promise<T> => {
      writes.current++;
      let result: T;
      try {
        result = await work();
      } catch {
        result = { status: "unknown", id: null, board: null } as T;
      } finally {
        writes.current--;
        lastWrite.current = Date.now();
      }
      if (result.board && writes.current === 0) show(result.board);
      setNotice(result.status === "ok" ? null : planCopy(result.status));
      if (!result.board) refresh();
      return result;
    },
    [show, refresh],
  );
  const act = useCallback<Plan["act"]>((op, args) => run(() => planAction(tripId, op, args)), [run, tripId]);

  const answer = useCallback<Plan["answer"]>(
    (optionId, level) => {
      setBoard((current) => withAnswer(current, optionId, level));
      shown.current = "";
      void act("answer", { optionId, level });
    },
    [act],
  );

  useEffect(() => {
    if (notice === null) return;
    const timer = setTimeout(() => setNotice(null), 6000);
    return () => clearTimeout(timer);
  }, [notice]);

  const plan = useMemo<Plan>(
    () => ({
      tripId,
      board,
      today,
      currency: isCurrencyCode(board.currency) ? board.currency : "USD",
      act,
      run,
      say: setNotice,
      answer,
      justLocked,
      dismissLocked: () => setJustLocked(null),
      openId,
      setOpenId,
    }),
    [tripId, board, today, act, run, answer, justLocked, openId],
  );

  return (
    // People who ask their device for less motion get fades instead of movement.
    <MotionConfig reducedMotion="user">
      <PlanContext value={plan}>
        {children}
        <p
          role="status"
          className="pointer-events-none fixed inset-x-4 bottom-24 z-40 mx-auto max-w-sm rounded-lg bg-ink px-4 py-3 text-center text-sm text-paper shadow-lg empty:hidden lg:bottom-8"
        >
          {notice}
        </p>
      </PlanContext>
    </MotionConfig>
  );
}
