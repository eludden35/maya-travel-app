"use client";

import { AnimatePresence, motion } from "motion/react";
import { useState } from "react";

import { MoneySheet } from "@/app/trips/_components/money-sheet";
import { OptionForm } from "@/app/trips/_components/plan/forms";
import { usePlan } from "@/app/trips/_components/plan/use-plan";
import { Avatar } from "@/components/jettison/avatar";
import { CheckIcon, CloseIcon, HeartIcon, OutLinkIcon } from "@/components/jettison/icons";
import { cx } from "@/lib/cx";
import { formatMoney } from "@/lib/money";
import { goingCount, modeLabel, seatNote, type Decision, type Level, type PlanOption } from "@/lib/plan-types";

export const SPRING = { type: "spring", stiffness: 420, damping: 26 } as const;

const ANSWERS: { level: Level; label: string; idea: string; icon: typeof HeartIcon; on: string }[] = [
  { level: "love", label: "Love it", idea: "I'm in", icon: HeartIcon, on: "border-ember-deep bg-ember-deep text-paper" },
  { level: "fine", label: "Works for me", idea: "Maybe", icon: CheckIcon, on: "border-ink bg-ink text-paper" },
  { level: "no", label: "Not for me", idea: "Skip", icon: CloseIcon, on: "border-secondary bg-secondary text-paper" },
];

export const answerLabel = (level: Level, kind: Decision["kind"]) => {
  const answer = ANSWERS.find((a) => a.level === level)!;
  return kind === "activity" ? answer.idea : answer.label;
};

export function myLevel(option: PlanOption, me: string): Level | null {
  return option.answers.love.includes(me) ? "love" : option.answers.fine.includes(me) ? "fine" : option.answers.no.includes(me) ? "no" : null;
}

/** The three answers. Tapping yours again takes it back. */
export function AnswerBar({ option, kind }: { option: PlanOption; kind: Decision["kind"] }) {
  const { board, answer } = usePlan();
  const mine = myLevel(option, board.viewer.id);
  return (
    <div role="group" aria-label={`Your answer on ${option.title}`} className="grid grid-cols-3 gap-1.5">
      {ANSWERS.map(({ level, icon: Icon, on }) => {
        const count = option.answers[level].length;
        const label = answerLabel(level, kind);
        return (
          <motion.button
            key={level}
            type="button"
            aria-pressed={mine === level}
            aria-label={`${label} ${count} ${count === 1 ? "person" : "people"}`}
            onClick={() => answer(option.id, mine === level ? null : level)}
            whileTap={{ scale: 0.9 }}
            animate={mine === level ? { scale: [1, 1.14, 1] } : { scale: 1 }}
            transition={SPRING}
            className={cx(
              "flex min-h-11 flex-col-reverse items-center justify-center gap-0.5 rounded-lg border px-1 py-1.5 text-xs leading-tight font-medium",
              mine === level ? on : "border-hairline bg-paper text-ink hover:border-ember/50",
            )}
          >
            {/* Label first for screen readers; shown under the count. */}
            <span>{label}</span>{" "}
            <span className="flex items-center gap-1">
              <Icon className="h-3.5 w-3.5" />
              <span className="tabular-nums">{count}</span>
            </span>
          </motion.button>
        );
      })}
    </div>
  );
}

const RING: Record<Level, string> = { love: "ring-ember-deep", fine: "ring-ink", no: "ring-hairline opacity-50 grayscale" };

/** Who answered what: faces slide into place as answers arrive. */
export function Faces({ option, kind }: { option: PlanOption; kind: Decision["kind"] }) {
  const { board } = usePlan();
  const people = (["love", "fine", "no"] as const).flatMap((level) =>
    option.answers[level].map((id) => ({ level, member: board.members.find((m) => m.id === id) })),
  );
  if (people.length === 0) {
    return <p className="text-xs text-secondary">No answers yet.</p>;
  }
  const names = (level: Level) =>
    option.answers[level].map((id) => board.members.find((m) => m.id === id)?.display_name).filter(Boolean).join(", ");
  return (
    <div>
      <ul aria-hidden="true" className="flex flex-wrap gap-1.5">
        <AnimatePresence initial={false}>
          {people.map(({ level, member }) =>
            member ? (
              <motion.li
                key={member.id}
                layout
                initial={{ scale: 0, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                exit={{ scale: 0, opacity: 0 }}
                transition={SPRING}
                title={`${member.display_name}: ${answerLabel(level, kind)}`}
                className={cx("rounded-full ring-2 ring-offset-1 ring-offset-paper", RING[level])}
              >
                <Avatar id={member.id} name={member.display_name} src={member.avatar_url} size="xs" />
              </motion.li>
            ) : null,
          )}
        </AnimatePresence>
      </ul>
      <p className="sr-only">
        {(["love", "fine", "no"] as const)
          .filter((level) => option.answers[level].length > 0)
          .map((level) => `${answerLabel(level, kind)}: ${names(level)}.`)
          .join(" ")}
      </p>
    </div>
  );
}

/** "$900.00 total · about $300.00 each". */
export function PriceLine({ option, decision }: { option: PlanOption; decision: Decision }) {
  const { board, currency } = usePlan();
  if (option.price === null) return null;
  const going = goingCount(board, decision);
  return (
    <p className="text-sm text-body">
      <span className="font-mono font-medium text-ink tabular-nums">{formatMoney(option.price, currency)}</span>
      {going > 1 ? (
        <span className="text-secondary">
          {" "}
          total · about{" "}
          <span className="font-mono text-ink tabular-nums">{formatMoney(Math.ceil(option.price / going), currency)}</span>{" "}
          each
        </span>
      ) : null}
    </p>
  );
}

/** For a ride: how, how many seats, and who drives. */
export function RideLine({ option, decision }: { option: PlanOption; decision: Decision }) {
  const { board } = usePlan();
  if (decision.kind !== "transport") return null;
  const mode = modeLabel(option.mode);
  const going = goingCount(board, decision);
  const seats = seatNote(option.seats, going);
  const short = option.seats !== null && option.seats < going;
  const driver = board.members.find((m) => m.id === option.driver_id);
  if (!mode && !seats && !driver) return null;
  return (
    <div className="flex flex-wrap items-center gap-1.5 text-xs">
      {mode ? <span className="rounded-full bg-ember-soft px-2.5 py-1 font-medium text-ink">{mode}</span> : null}
      {seats ? <span className={cx("rounded-full px-2.5 py-1", short ? "bg-ink font-medium text-paper" : "bg-card text-body")}>{seats}</span> : null}
      {driver ? <span className="rounded-full bg-card px-2.5 py-1 text-body">{driver.id === board.viewer.id ? "You drive" : `${driver.display_name} drives`}</span> : null}
    </div>
  );
}

const TEXT_BUTTON = "inline-flex h-11 items-center rounded-md px-3 text-sm text-secondary hover:bg-card hover:text-ink";

/** One choice in a decision: what it is, what people think, and (for planners) locking it in. */
export function OptionCard({ option, decision, index }: { option: PlanOption; decision: Decision; index: number }) {
  const { board, act } = usePlan();
  const [confirming, setConfirming] = useState<"lock" | "remove" | null>(null);
  const [busy, setBusy] = useState(false);
  const leading = decision.suggested_option_id === option.id;
  const chosen = decision.chosen_option_id === option.id;
  const canChange = board.viewer.can_lock || option.added_by === board.viewer.id;
  const adder = board.members.find((m) => m.id === option.added_by);
  const run = async (op: "lock" | "removeOption") => {
    setBusy(true);
    await act(op, op === "lock" ? { decisionId: decision.id, optionId: option.id } : { optionId: option.id });
    setBusy(false);
    setConfirming(null);
  };

  return (
    <motion.li
      layout
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: leading ? -3 : 0 }}
      exit={{ opacity: 0, scale: 0.95 }}
      transition={{ ...SPRING, delay: Math.min(index, 6) * 0.04 }}
      className={cx(
        "relative flex flex-col overflow-hidden rounded-xl border bg-paper",
        leading || chosen ? "border-ember-deep shadow-md ring-2 ring-ember/25" : "border-hairline",
      )}
    >
      <div className="relative h-36 bg-map">
        {option.image_url ? (
          // eslint-disable-next-line @next/next/no-img-element -- a copy kept in our own storage
          <img src={option.image_url} alt="" loading="lazy" className="h-full w-full object-cover" />
        ) : (
          <div aria-hidden="true" className="flex h-full items-center justify-center bg-linear-to-br from-map via-map-land to-map-water">
            <span className="font-display text-5xl text-ink/15">{Array.from(option.title)[0]?.toUpperCase()}</span>
          </div>
        )}
        {leading ? (
          <motion.span
            layoutId={`leading-${decision.id}`}
            transition={SPRING}
            className="absolute top-2 left-2 rounded-full bg-ember-deep px-3 py-1 text-xs font-medium text-paper shadow"
          >
            Leading
          </motion.span>
        ) : null}
        {option.suggested ? (
          <span className="absolute top-2 right-2 rounded-full bg-paper/90 px-2.5 py-1 text-xs text-secondary">
            Suggested idea
          </span>
        ) : null}
      </div>

      <div className="flex flex-1 flex-col gap-3 p-4">
        <div className="flex flex-col gap-1">
          <h4 className="font-display text-lg leading-tight break-words text-ink">{option.title}</h4>
          <PriceLine option={option} decision={decision} />
          <RideLine option={option} decision={decision} />
          {option.note ? <p className="text-sm leading-relaxed break-words whitespace-pre-line text-secondary">{option.note}</p> : null}
          {option.url ? (
            <a
              href={option.url}
              target="_blank"
              rel="noopener noreferrer nofollow"
              className="inline-flex min-h-11 items-center gap-1 self-start text-sm text-ink underline decoration-ember underline-offset-4"
            >
              Open the link <OutLinkIcon className="h-3.5 w-3.5" />
              <span className="sr-only"> for {option.title}, in a new tab</span>
            </a>
          ) : null}
        </div>

        <div className="mt-auto flex flex-col gap-3">
          <AnswerBar option={option} kind={decision.kind} />
          <Faces option={option} kind={decision.kind} />
        </div>

        <div className="flex flex-wrap items-center justify-between gap-x-2 border-t border-hairline pt-2">
          <p className="text-xs text-secondary">{adder ? `Added by ${adder.id === board.viewer.id ? "you" : adder.display_name}` : " "}</p>
          <div className="-mr-2 flex">
            {canChange ? (
              <MoneySheet
                title="Edit option"
                trigger="Edit"
                triggerAriaLabel={`Edit ${option.title}`}
                triggerClassName={TEXT_BUTTON}
              >
                <OptionForm decision={decision} option={option} />
              </MoneySheet>
            ) : null}
            {canChange && !chosen ? (
              <button
                type="button"
                disabled={busy}
                aria-label={confirming === "remove" ? `Yes, remove ${option.title}` : `Remove ${option.title}`}
                onClick={() => (confirming === "remove" ? void run("removeOption") : setConfirming("remove"))}
                onBlur={() => setConfirming((c) => (c === "remove" ? null : c))}
                className={cx(TEXT_BUTTON, confirming === "remove" && "text-error hover:text-error")}
              >
                {confirming === "remove" ? "Yes, remove" : "Remove"}
              </button>
            ) : null}
          </div>
        </div>

        {board.viewer.can_lock && decision.status === "open" && decision.kind !== "activity" ? (
          <motion.button
            type="button"
            disabled={busy}
            whileTap={{ scale: 0.97 }}
            aria-label={confirming === "lock" ? `Tap again to lock it in: ${option.title}` : `Lock this in: ${option.title}`}
            onClick={() => (confirming === "lock" ? void run("lock") : setConfirming("lock"))}
            onBlur={() => setConfirming((c) => (c === "lock" ? null : c))}
            className={cx(
              "h-12 rounded-md px-4 text-sm font-medium disabled:opacity-60",
              confirming === "lock" ? "bg-ember-deep text-paper" : "border border-ink bg-paper text-ink hover:bg-card",
            )}
          >
            {busy ? "Locking…" : confirming === "lock" ? "Tap again to lock it in" : "Lock this in"}
          </motion.button>
        ) : null}
      </div>
    </motion.li>
  );
}
