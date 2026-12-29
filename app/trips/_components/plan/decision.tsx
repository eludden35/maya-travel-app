"use client";

import { AnimatePresence, motion } from "motion/react";
import Link from "next/link";
import { useId, useState, type ReactNode } from "react";

import { MoneySheet } from "@/app/trips/_components/money-sheet";
import { DecisionForm, OptionForm } from "@/app/trips/_components/plan/forms";
import { OptionCard, PriceLine, SPRING, RideLine } from "@/app/trips/_components/plan/option";
import { usePlan } from "@/app/trips/_components/plan/use-plan";
import { Avatar } from "@/components/jettison/avatar";
import { CheckIcon, DownIcon, OutLinkIcon, PlusIcon } from "@/components/jettison/icons";
import { cx } from "@/lib/cx";
import { formatMoney } from "@/lib/money";
import { dayRange, dueCopy, goingCount, shortDay, type Decision } from "@/lib/plan-types";

const TEXT_BUTTON = "inline-flex h-11 items-center rounded-md px-3 text-sm text-secondary hover:bg-card hover:text-ink";

/** A button that asks once more before it acts. */
function TwoTap({ label, confirm, onConfirm, danger }: { label: string; confirm: string; onConfirm: () => Promise<unknown>; danger?: boolean }) {
  const [armed, setArmed] = useState(false);
  const [busy, setBusy] = useState(false);
  return (
    <button
      type="button"
      disabled={busy}
      onBlur={() => setArmed(false)}
      onClick={async () => {
        if (!armed) return setArmed(true);
        setBusy(true);
        await onConfirm();
        setBusy(false);
        setArmed(false);
      }}
      className={cx(TEXT_BUTTON, armed && (danger ? "text-error hover:text-error" : "font-medium text-ink"))}
    >
      {armed ? confirm : label}
    </button>
  );
}

/** After a decision is locked: go with it, or do your own thing. Nobody is asked why. */
function MyChoice({ decision }: { decision: Decision }) {
  const { board, act } = usePlan();
  const mine = decision.out.find((o) => o.user_id === board.viewer.id);
  const [note, setNote] = useState(mine?.note ?? "");
  const [busy, setBusy] = useState(false);
  const id = useId();
  const choose = async (out: boolean) => {
    setBusy(true);
    await act("setOut", { decisionId: decision.id, out, note: out ? note : null });
    setBusy(false);
  };
  const tab = (on: boolean) =>
    cx(
      "relative z-10 flex min-h-11 flex-1 items-center justify-center rounded-md px-3 text-center text-sm font-medium",
      on ? "text-paper" : "text-ink",
    );
  return (
    <div className="flex flex-col gap-3">
      <div role="radiogroup" aria-label="Your choice" className="flex gap-1 rounded-lg bg-paper p-1">
        {[false, true].map((out) => {
          const on = (mine !== undefined) === out;
          return (
            <button key={String(out)} type="button" role="radio" aria-checked={on} disabled={busy} onClick={() => void choose(out)} className={tab(on)}>
              {on ? (
                <motion.span layoutId={`choice-${decision.id}`} transition={SPRING} className="absolute inset-0 -z-10 rounded-md bg-ink" />
              ) : null}
              {out ? "Doing my own thing" : "Going with the plan"}
            </button>
          );
        })}
      </div>
      <AnimatePresence initial={false}>
        {mine ? (
          <motion.form
            key="note"
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            className="flex items-end gap-2 overflow-hidden"
            onSubmit={(event) => {
              event.preventDefault();
              void choose(true);
            }}
          >
            <label htmlFor={id} className="flex min-w-0 flex-1 flex-col gap-1 text-xs text-secondary">
              What are you doing instead? (optional, so the group knows)
              <input
                id={id}
                type="text"
                maxLength={120}
                value={note}
                onChange={(event) => setNote(event.target.value)}
                placeholder="Staying with family"
                className="h-11 rounded-md border border-hairline bg-paper px-3 text-sm text-ink focus-visible:outline-2 focus-visible:outline-ember"
              />
            </label>
            <button type="submit" disabled={busy} className="h-11 shrink-0 rounded-md border border-hairline bg-paper px-4 text-sm font-medium text-ink hover:bg-card">
              Save
            </button>
          </motion.form>
        ) : null}
      </AnimatePresence>
    </div>
  );
}

/** The locked choice, as a ticket: who's going, what it costs each, and your own choice. */
function LockedTicket({ decision }: { decision: Decision }) {
  const { tripId, board, currency, act } = usePlan();
  const chosen = decision.options.find((o) => o.id === decision.chosen_option_id);
  if (!chosen) return null;
  const outIds = new Set(decision.out.map((o) => o.user_id));
  const going = board.members.filter((m) => !outIds.has(m.id));
  const iAmOut = outIds.has(board.viewer.id);
  const each = chosen.price !== null ? Math.ceil(chosen.price / goingCount(board, decision)) : null;
  return (
    <motion.div layout className="receipt-edge relative flex flex-col gap-4 bg-card px-4 pt-4 pb-7 sm:px-5">
      <span className="animate-stamp absolute top-4 right-4 -rotate-6 rounded border-2 border-ember-ink px-2 py-0.5 font-mono text-xs font-semibold tracking-[0.2em] text-ember-ink uppercase">
        Locked in
      </span>
      <div className="flex flex-col gap-1 pr-24">
        <p className="font-mono text-xs tracking-wider text-secondary uppercase">The plan</p>
        <h4 className="font-display text-2xl leading-tight break-words text-ink">{chosen.title}</h4>
        <PriceLine option={chosen} decision={decision} />
        <RideLine option={chosen} decision={decision} />
        {chosen.url ? (
          <a
            href={chosen.url}
            target="_blank"
            rel="noopener noreferrer nofollow"
            className="inline-flex min-h-11 items-center gap-1 self-start text-sm text-ink underline decoration-ember underline-offset-4"
          >
            Open the link <OutLinkIcon className="h-3.5 w-3.5" />
            <span className="sr-only"> for {chosen.title}, in a new tab</span>
          </a>
        ) : null}
      </div>

      <div className="flex flex-col gap-2 border-t border-dashed border-stamp pt-3">
        <div className="flex items-center gap-2">
          <ul aria-hidden="true" className="flex -space-x-2">
            {going.slice(0, 8).map((m) => (
              <motion.li key={m.id} layout transition={SPRING} className="rounded-full ring-2 ring-card">
                <Avatar id={m.id} name={m.display_name} src={m.avatar_url} size="xs" />
              </motion.li>
            ))}
          </ul>
          <p className="text-sm text-body">
            <span className="font-medium text-ink">{going.length}</span> going with the plan
            <span className="sr-only">: {going.map((m) => m.display_name).join(", ")}</span>
          </p>
        </div>
        {decision.out.map((out) => {
          const member = board.members.find((m) => m.id === out.user_id);
          return member ? (
            <p key={out.user_id} className="text-sm text-secondary">
              {member.id === board.viewer.id ? "You're" : `${member.display_name} is`} doing {member.id === board.viewer.id ? "your" : "their"} own
              thing{out.note ? `: ${out.note}` : "."}
            </p>
          ) : null;
        })}
      </div>

      <MyChoice decision={decision} />

      {decision.cost_split ? (
        <p className="text-sm text-secondary">
          The cost is split on the{" "}
          <Link href={`/trips/${tripId}?tab=money`} className="text-ink underline decoration-ember underline-offset-4">
            Money tab
          </Link>
          .
        </p>
      ) : each !== null && !iAmOut ? (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-paper px-3 py-1">
          <p className="text-sm text-body">
            Paid for it? Split it {going.length === 1 ? "to yourself" : `${going.length} ways`}, {formatMoney(each, currency)} each.
          </p>
          <TwoTap label="I paid, split it" confirm="Tap again to add the expense" onConfirm={() => act("splitCost", { decisionId: decision.id })} />
        </div>
      ) : null}
    </motion.div>
  );
}

function StatusChip({ decision }: { decision: Decision }) {
  const leading = decision.options.find((o) => o.id === decision.suggested_option_id);
  if (decision.status === "decided") {
    return (
      <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-success px-2.5 py-1 text-xs font-medium text-paper">
        <CheckIcon className="h-3 w-3" /> Decided
      </span>
    );
  }
  return (
    <span className="shrink-0 rounded-full bg-ember-soft px-2.5 py-1 text-xs font-medium text-ink">
      {leading ? "Leading pick" : decision.options.length === 0 ? "Needs options" : "Open"}
    </span>
  );
}

/**
 * One decision: closed, a line that says where it stands; open, its options
 * and what everyone thinks. One is open at a time.
 */
export function DecisionCard({ decision, open, onToggle, icon }: { decision: Decision; open: boolean; onToggle: () => void; icon: ReactNode }) {
  const { board, act, today } = usePlan();
  const [showAll, setShowAll] = useState(false);
  const panel = useId();
  const decided = decision.status === "decided";
  const answered = new Set(decision.options.flatMap((o) => [...o.answers.love, ...o.answers.fine, ...o.answers.no]));
  const others = decision.options.filter((o) => o.id !== decision.chosen_option_id);
  const shown = decided ? (showAll ? others : []) : decision.options;
  const when = dayRange(decision.start_date, decision.end_date);

  return (
    <motion.li id={`decision-${decision.id}`} layout="position" transition={SPRING} className="scroll-mt-20 overflow-hidden rounded-xl border border-hairline bg-paper">
      <h3>
        <button
          type="button"
          aria-expanded={open}
          aria-controls={panel}
          onClick={onToggle}
          className="flex min-h-16 w-full items-center gap-3 px-4 py-3 text-left hover:bg-card/60"
        >
          <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-ember-soft text-ember-deep">{icon}</span>
          <span className="flex min-w-0 flex-1 flex-col gap-0.5">
            <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
              <span className="font-display text-lg leading-tight break-words text-ink">{decision.title}</span>
              <StatusChip decision={decision} />
            </span>
            <span className="text-xs text-secondary">
              {[
                when,
                `${decision.options.length} ${decision.options.length === 1 ? "option" : "options"}`,
                !decided && answered.size > 0 ? `${answered.size} of ${board.members.length} answered` : null,
                !decided && decision.decide_by ? `decide by ${shortDay(decision.decide_by)}, ${dueCopy(decision.decide_by, today)}` : null,
              ]
                .filter(Boolean)
                .join(" · ")}
            </span>
          </span>
          <motion.span animate={{ rotate: open ? 180 : 0 }} transition={SPRING} className="shrink-0 text-secondary">
            <DownIcon className="h-4 w-4" />
          </motion.span>
        </button>
      </h3>

      <AnimatePresence initial={false}>
        {open ? (
          <motion.div
            id={panel}
            key="panel"
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ type: "spring", stiffness: 300, damping: 32 }}
            className="overflow-hidden"
          >
            <div className="flex flex-col gap-4 border-t border-hairline p-4">
              {decided ? <LockedTicket decision={decision} /> : null}
              {!decided && decision.options.length === 0 ? (
                <p className="rounded-lg bg-card px-4 py-3 text-sm text-secondary">
                  No options yet. Paste a link to a place you like, and everyone can say what they think.
                </p>
              ) : null}
              {!decided && decision.options.length > 0 && !decision.suggested_option_id ? (
                <p className="text-sm text-secondary">Answer each one. The app will point to the pick with the most support.</p>
              ) : null}
              {shown.length > 0 ? (
                <ul className="grid gap-4 pt-1 sm:grid-cols-2">
                  <AnimatePresence initial={false}>
                    {shown.map((option, index) => (
                      <OptionCard key={option.id} option={option} decision={decision} index={index} />
                    ))}
                  </AnimatePresence>
                </ul>
              ) : null}

              <div className="flex flex-wrap items-center gap-x-1 gap-y-2">
                {!decided ? (
                  <MoneySheet
                    title="Add an option"
                    trigger={
                      <>
                        <PlusIcon className="h-4 w-4" /> Add an option
                      </>
                    }
                    triggerClassName="inline-flex min-h-11 items-center gap-2 rounded-md bg-ember-deep px-4 text-sm font-medium text-paper hover:bg-ember-deep/90"
                  >
                    <OptionForm decision={decision} />
                  </MoneySheet>
                ) : others.length > 0 ? (
                  <button type="button" aria-expanded={showAll} onClick={() => setShowAll((s) => !s)} className={TEXT_BUTTON}>
                    {showAll ? "Hide" : "Show"} the other {others.length === 1 ? "option" : `${others.length} options`}
                  </button>
                ) : null}
                {board.viewer.can_lock ? (
                  <span className="ml-auto flex flex-wrap">
                    <MoneySheet title="Edit decision" trigger="Edit" triggerAriaLabel={`Edit ${decision.title}`} triggerClassName={TEXT_BUTTON}>
                      <DecisionForm kind={decision.kind} decision={decision} />
                    </MoneySheet>
                    {decided ? (
                      <TwoTap
                        label="Reopen"
                        confirm={decision.cost_split ? "Reopen? The expense stays" : "Tap again to reopen"}
                        onConfirm={() => act("reopen", { decisionId: decision.id })}
                      />
                    ) : null}
                    <TwoTap label="Remove" confirm="Yes, remove it" danger onConfirm={() => act("removeDecision", { decisionId: decision.id })} />
                  </span>
                ) : null}
              </div>
            </div>
          </motion.div>
        ) : null}
      </AnimatePresence>
    </motion.li>
  );
}
