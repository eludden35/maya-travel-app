"use client";

import { AnimatePresence, motion } from "motion/react";

import { SPRING } from "@/app/trips/_components/plan/option";
import { usePlan } from "@/app/trips/_components/plan/use-plan";
import { CheckIcon } from "@/components/jettison/icons";
import { cx } from "@/lib/cx";
import {
  areaProgress,
  myProgress,
  nextStep,
  type Decision,
} from "@/lib/plan-types";

const SIZE = 56;
const STROKE = 5;
const RADIUS = (SIZE - STROKE) / 2;

/** How far along one part of the plan is, as a ring that fills. */
function Ring({
  label,
  done,
  total,
  unit,
}: {
  label: string;
  done: number;
  total: number;
  unit: string;
}) {
  const complete = total > 0 && done === total;
  return (
    <li>
      <div
        className="flex flex-col items-center gap-1"
        role="img"
        aria-label={`${label}: ${done} of ${total} ${unit}`}
      >
        <span
          className="relative inline-flex"
          style={{ width: SIZE, height: SIZE }}
          aria-hidden
        >
          <svg
            width={SIZE}
            height={SIZE}
            viewBox={`0 0 ${SIZE} ${SIZE}`}
            className="-rotate-90"
          >
            <circle
              cx={SIZE / 2}
              cy={SIZE / 2}
              r={RADIUS}
              fill="none"
              strokeWidth={STROKE}
              className="stroke-hairline"
            />
            <motion.circle
              cx={SIZE / 2}
              cy={SIZE / 2}
              r={RADIUS}
              fill="none"
              strokeWidth={STROKE}
              strokeLinecap="round"
              className={complete ? "stroke-success" : "stroke-ember-deep"}
              initial={{ pathLength: 0 }}
              animate={{
                pathLength: total === 0 ? 0 : done / total,
                opacity: done > 0 ? 1 : 0,
              }}
              transition={{ type: "spring", stiffness: 60, damping: 16 }}
            />
          </svg>
          <span className="absolute inset-0 flex items-center justify-center">
            <AnimatePresence mode="popLayout" initial={false}>
              {complete ? (
                <motion.span
                  key="done"
                  initial={{ scale: 0, rotate: -40 }}
                  animate={{ scale: 1, rotate: 0 }}
                  exit={{ scale: 0 }}
                  transition={SPRING}
                  className="text-success"
                >
                  <CheckIcon className="h-5 w-5" />
                </motion.span>
              ) : (
                <motion.span
                  key={`${done}/${total}`}
                  initial={{ y: 8, opacity: 0 }}
                  animate={{ y: 0, opacity: 1 }}
                  exit={{ y: -8, opacity: 0 }}
                  transition={{ duration: 0.2 }}
                  className="font-mono text-xs text-ink tabular-nums"
                >
                  {done}/{total}
                </motion.span>
              )}
            </AnimatePresence>
          </span>
        </span>
        <span className="text-xs text-secondary" aria-hidden>
          {label}
        </span>
      </div>
    </li>
  );
}

export type PlanArea = { kind: Decision["kind"] | "flights"; label: string; unit: string };

/**
 * The top of the Plan tab: the one thing to do next, and how far along each
 * part of the plan is. It's here so nobody has to work out where things stand.
 */
export function YourPlan({ areas }: { areas: PlanArea[] }) {
  const { board, today, setOpenId } = usePlan();
  const step = nextStep(board, today);
  const mine = myProgress(board);

  const go = () => {
    if (step.decisionId === null) return;
    setOpenId(step.decisionId);
    // After the decision has unfolded.
    requestAnimationFrame(() => {
      const target = document.getElementById(`decision-${step.decisionId}`);
      const calm = window.matchMedia(
        "(prefers-reduced-motion: reduce)",
      ).matches;
      target?.scrollIntoView({
        behavior: calm ? "auto" : "smooth",
        block: "start",
      });
      target
        ?.querySelector<HTMLElement>("button")
        ?.focus({ preventScroll: true });
    });
  };

  return (
    <section
      aria-labelledby="your-plan"
      className="paper-grain overflow-hidden rounded-xl border border-hairline bg-card px-4 py-4 sm:px-5"
    >
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex min-w-0 flex-col gap-1">
          <h2
            id="your-plan"
            className="font-mono text-xs tracking-wider text-secondary uppercase"
          >
            Your plan
          </h2>
          {/* Polite: a screen reader hears the next step when it changes. */}
          <div aria-live="polite" className="relative">
            <AnimatePresence mode="wait" initial={false}>
              <motion.div
                key={step.title}
                initial={{ y: 14, opacity: 0 }}
                animate={{ y: 0, opacity: 1 }}
                exit={{ y: -10, opacity: 0 }}
                transition={{ duration: 0.22, ease: "easeOut" }}
                className="flex flex-col gap-1"
              >
                <p className="font-display text-2xl leading-tight break-words text-ink">
                  {step.title}
                </p>
                <p className="text-sm text-secondary">{step.detail}</p>
              </motion.div>
            </AnimatePresence>
          </div>
          {step.cta ? (
            <motion.button
              type="button"
              onClick={go}
              whileTap={{ scale: 0.96 }}
              whileHover={{ x: 2 }}
              transition={SPRING}
              className={cx(
                "mt-2 inline-flex min-h-11 items-center gap-2 self-start rounded-md px-4 text-sm font-medium",
                step.kind === "lock"
                  ? "bg-ink text-paper"
                  : "bg-ember-deep text-paper",
              )}
            >
              {step.cta}
              <motion.span
                aria-hidden
                animate={{ x: [0, 4, 0] }}
                transition={{
                  duration: 1.4,
                  repeat: Infinity,
                  repeatDelay: 1.2,
                  ease: "easeInOut",
                }}
              >
                →
              </motion.span>
            </motion.button>
          ) : null}
        </div>
        {board.decisions.length > 0 ? (
          <ul className="flex shrink-0 gap-4 sm:gap-5">
            {areas.map(({ kind, label, unit }) => {
              const { done, total } = areaProgress(board, kind);
              return total > 0 ? (
                <Ring
                  key={kind}
                  label={label}
                  done={done}
                  total={total}
                  unit={unit}
                />
              ) : null;
            })}
            {mine.total > 0 ? (
              <Ring
                label="Your say"
                done={mine.done}
                total={mine.total}
                unit="answered by you"
              />
            ) : null}
          </ul>
        ) : null}
      </div>
    </section>
  );
}
