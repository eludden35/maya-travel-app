"use client";

import { AnimatePresence, motion, useMotionValue, useTransform, type PanInfo } from "motion/react";
import { useState, type FormEvent } from "react";

import { suggestIdeasAction } from "@/app/_actions/plan-actions";
import { MoneySheet, useFinishSheet } from "@/app/trips/_components/money-sheet";
import { OptionForm } from "@/app/trips/_components/plan/forms";
import { AnswerBar, Faces, SPRING, myLevel } from "@/app/trips/_components/plan/option";
import { usePlan } from "@/app/trips/_components/plan/use-plan";
import { CheckIcon, CloseIcon, HeartIcon, OutLinkIcon, PlusIcon, TicketIcon } from "@/components/jettison/icons";
import { cx } from "@/lib/cx";
import { formatMoney } from "@/lib/money";
import { formatMomentTime } from "@/lib/moment-days";
import { planCopy, shortDay, type Decision, type Level, type PlanOption } from "@/lib/plan-types";

const ADD_BUTTON =
  "inline-flex min-h-11 shrink-0 items-center gap-2 rounded-md border border-hairline bg-paper px-4 text-sm font-medium text-ink hover:bg-card";
const TEXT_BUTTON = "inline-flex h-11 items-center rounded-md px-3 text-sm text-secondary hover:bg-card hover:text-ink";
const FIELD =
  "h-12 w-full min-w-0 rounded-md border border-hairline bg-paper px-3 font-normal text-ink focus-visible:outline-2 focus-visible:outline-ember";
const LABEL = "flex min-w-0 flex-col gap-1.5 text-sm font-medium text-ink";

/** How far a card has to be dragged before it counts as an answer. */
const SWIPE = 90;

function Picture({ idea, className }: { idea: PlanOption; className: string }) {
  return idea.image_url ? (
    // eslint-disable-next-line @next/next/no-img-element -- a copy kept in our own storage
    <img src={idea.image_url} alt="" draggable={false} className={cx("object-cover", className)} />
  ) : (
    <div aria-hidden="true" className={cx("flex items-center justify-center bg-linear-to-br from-map via-map-land to-map-water", className)}>
      <span className="font-display text-6xl text-ink/15">{Array.from(idea.title)[0]?.toUpperCase()}</span>
    </div>
  );
}

function LookItUp({ idea }: { idea: PlanOption }) {
  return idea.url ? (
    <a
      href={idea.url}
      target="_blank"
      rel="noopener noreferrer nofollow"
      className="inline-flex min-h-11 items-center gap-1 self-start text-sm text-ink underline decoration-ember underline-offset-4"
    >
      {idea.suggested ? "Look it up" : "Open the link"} <OutLinkIcon className="h-3.5 w-3.5" />
      <span className="sr-only"> for {idea.title}, in a new tab</span>
    </a>
  ) : null;
}

/** The card on top of the deck: drag it, or use the buttons under it. */
function TopCard({ idea, onAnswer }: { idea: PlanOption; onAnswer: (level: Level) => void }) {
  const { currency } = usePlan();
  const x = useMotionValue(0);
  const rotate = useTransform(x, [-200, 200], [-12, 12]);
  const inOpacity = useTransform(x, [20, SWIPE], [0, 1]);
  const skipOpacity = useTransform(x, [-SWIPE, -20], [1, 0]);
  const dragEnd = (_: unknown, info: PanInfo) => {
    if (info.offset.x > SWIPE) onAnswer("love");
    else if (info.offset.x < -SWIPE) onAnswer("no");
  };
  return (
    <motion.article
      aria-label={idea.title}
      drag="x"
      dragSnapToOrigin
      dragElastic={0.7}
      onDragEnd={dragEnd}
      style={{ x, rotate }}
      whileDrag={{ scale: 1.03, cursor: "grabbing" }}
      className="absolute inset-0 flex cursor-grab touch-pan-y flex-col overflow-hidden rounded-2xl border border-hairline bg-paper shadow-lg select-none"
    >
      <div className="relative min-h-0 flex-1">
        <Picture idea={idea} className="absolute inset-0 h-full w-full" />
        <motion.span style={{ opacity: inOpacity }} aria-hidden className="absolute top-4 left-4 -rotate-12 rounded border-[3px] border-success bg-paper/90 px-3 py-1 font-mono text-sm font-semibold tracking-widest text-success uppercase">
          I&apos;m in
        </motion.span>
        <motion.span style={{ opacity: skipOpacity }} aria-hidden className="absolute top-4 right-4 rotate-12 rounded border-[3px] border-secondary bg-paper/90 px-3 py-1 font-mono text-sm font-semibold tracking-widest text-secondary uppercase">
          Skip
        </motion.span>
        {idea.suggested ? (
          <span className="absolute bottom-2 left-2 rounded-full bg-paper/90 px-2.5 py-1 text-xs text-secondary">Suggested by Claude</span>
        ) : null}
      </div>
      <div className="flex flex-col gap-1 p-4">
        <h4 className="font-display text-xl leading-tight break-words text-ink">{idea.title}</h4>
        {idea.price !== null ? <p className="font-mono text-sm text-ink tabular-nums">{formatMoney(idea.price, currency)} for the group</p> : null}
        {idea.note ? <p className="line-clamp-3 text-sm leading-relaxed break-words text-secondary">{idea.note}</p> : null}
        <LookItUp idea={idea} />
      </div>
    </motion.article>
  );
}

/** Where a card flies when it's answered. */
const FLY: Record<Level, { x: number; y: number; rotate: number }> = {
  love: { x: 420, y: -40, rotate: 18 },
  fine: { x: 0, y: -360, rotate: 0 },
  no: { x: -420, y: -40, rotate: -18 },
};

const CARD = {
  behind: { scale: 0.95, y: 10, opacity: 0.75 },
  top: { scale: 1, y: 0, opacity: 1, x: 0, rotate: 0 },
  gone: (level: Level) => ({ ...FLY[level], opacity: 0, transition: { duration: 0.28, ease: "easeIn" as const } }),
};

/**
 * The ideas this person hasn't weighed in on, one at a time. Swiping is the
 * fun way; the three buttons do the same for everyone.
 */
function Deck({ ideas }: { ideas: PlanOption[] }) {
  const { answer } = usePlan();
  const [leaving, setLeaving] = useState<Level>("love");
  const top = ideas[0];
  if (!top) return null;
  const say = (level: Level) => {
    setLeaving(level);
    // Let the exit direction land before the card goes.
    requestAnimationFrame(() => answer(top.id, level));
  };
  return (
    <div className="flex flex-col items-center gap-4 rounded-xl border border-hairline bg-card px-4 py-5">
      <p className="text-sm text-secondary" aria-live="polite">
        {ideas.length === 1 ? "1 idea left to look at" : `${ideas.length} ideas to look at`}
      </p>
      <div className="relative h-[22rem] w-full max-w-xs">
        {ideas.slice(1, 3).map((idea, i) => (
          <motion.div
            key={idea.id}
            aria-hidden
            layout
            initial={false}
            animate={{ scale: 1 - (i + 1) * 0.05, y: (i + 1) * 10, opacity: 1 - (i + 1) * 0.25 }}
            transition={SPRING}
            className="absolute inset-0 overflow-hidden rounded-2xl border border-hairline bg-paper"
          >
            <Picture idea={idea} className="h-full w-full" />
          </motion.div>
        ))}
        <AnimatePresence custom={leaving} initial={false}>
          <motion.div
            key={top.id}
            custom={leaving}
            className="absolute inset-0"
            variants={CARD}
            initial="behind"
            animate="top"
            exit="gone"
            transition={SPRING}
          >
            <TopCard idea={top} onAnswer={say} />
          </motion.div>
        </AnimatePresence>
      </div>
      <div role="group" aria-label={`Quick answer: ${top.title}`} className="flex items-center gap-3">
        {(
          [
            { level: "no", label: "Skip", icon: CloseIcon, style: "border-hairline bg-paper text-secondary" },
            { level: "fine", label: "Maybe", icon: CheckIcon, style: "border-ink bg-paper text-ink" },
            { level: "love", label: "I'm in", icon: HeartIcon, style: "border-ember-deep bg-ember-deep text-paper" },
          ] as const
        ).map(({ level, label, icon: Icon, style }) => (
          <motion.button
            key={level}
            type="button"
            onClick={() => say(level)}
            whileTap={{ scale: 0.88 }}
            whileHover={{ y: -2 }}
            transition={SPRING}
            className={cx("inline-flex min-h-12 items-center gap-2 rounded-full border px-5 text-sm font-medium", style)}
          >
            <Icon className="h-4 w-4" /> {label}
          </motion.button>
        ))}
      </div>
    </div>
  );
}

/** When an idea goes on the itinerary. Lives inside a sheet. */
function PlanIdeaForm({ idea }: { idea: PlanOption }) {
  const { board, act } = usePlan();
  const finish = useFinishSheet();
  const [date, setDate] = useState(idea.date ?? board.trip.start_date ?? "");
  const [time, setTime] = useState(idea.time ?? "");
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (!date) {
      setError("Pick a day.");
      return;
    }
    setPending(true);
    const result = await act("planIdea", { optionId: idea.id, date, time: time || null });
    setPending(false);
    if (result.status === "ok") finish("On the itinerary.");
    else setError(planCopy(result.status));
  };
  return (
    <form onSubmit={submit} noValidate className="flex flex-col gap-5 px-6 pt-5 pb-6">
      <p className="text-sm text-secondary">
        {idea.title} goes on the itinerary for everyone to see. Nobody has to come: it&apos;s where the people who are in will be.
      </p>
      <div className="grid grid-cols-2 gap-3">
        <label className={LABEL}>
          Day
          <input type="date" name="date" value={date} min={board.trip.start_date ?? undefined} max={board.trip.end_date ?? undefined} onChange={(e) => setDate(e.target.value)} className={FIELD} />
        </label>
        <label className={LABEL}>
          <span>
            Time <span className="font-normal text-secondary">(optional)</span>
          </span>
          <input type="time" name="time" value={time} onChange={(e) => setTime(e.target.value)} className={FIELD} />
        </label>
      </div>
      {error ? (
        <p role="alert" className="text-sm text-error">
          {error}
        </p>
      ) : null}
      <button type="submit" disabled={pending} className="h-12 rounded-md bg-ember-deep font-medium text-paper hover:bg-ember-deep/90 disabled:opacity-60">
        {pending ? "Saving…" : "Put it on the itinerary"}
      </button>
    </form>
  );
}

/** One idea on the board: who's in, and for planners, when it happens. */
function IdeaRow({ idea, decision }: { idea: PlanOption; decision: Decision }) {
  const { board, act } = usePlan();
  const [confirming, setConfirming] = useState(false);
  const canChange = board.viewer.can_lock || idea.added_by === board.viewer.id;
  const adder = board.members.find((m) => m.id === idea.added_by);
  return (
    <motion.li
      layout
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, scale: 0.96 }}
      transition={SPRING}
      className={cx("flex flex-col gap-3 rounded-xl border bg-paper p-4", idea.on_itinerary ? "border-success/60" : "border-hairline")}
    >
      <div className="flex gap-3">
        <Picture idea={idea} className="h-16 w-16 shrink-0 rounded-lg [&>span]:text-3xl" />
        <div className="flex min-w-0 flex-1 flex-col gap-0.5">
          <h4 className="font-display text-lg leading-tight break-words text-ink">{idea.title}</h4>
          {idea.on_itinerary && idea.date ? (
            <motion.p layout initial={{ scale: 0.8, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={SPRING} className="inline-flex items-center gap-1 self-start rounded-full bg-success px-2.5 py-0.5 text-xs font-medium text-paper">
              <TicketIcon className="h-3.5 w-3.5" /> On the itinerary · {shortDay(idea.date)}
              {idea.time ? `, ${formatMomentTime(idea.time)}` : ""}
            </motion.p>
          ) : null}
          {idea.note ? <p className="text-sm leading-relaxed break-words whitespace-pre-line text-secondary">{idea.note}</p> : null}
          <LookItUp idea={idea} />
        </div>
      </div>
      <AnswerBar option={idea} kind="activity" />
      <Faces option={idea} kind="activity" />
      <div className="flex flex-wrap items-center justify-between gap-x-2 border-t border-hairline pt-2">
        <p className="text-xs text-secondary">
          {idea.suggested ? "Suggested by Claude. Check it before you count on it." : adder ? `Added by ${adder.id === board.viewer.id ? "you" : adder.display_name}` : " "}
        </p>
        <div className="-mr-2 flex flex-wrap">
          {board.viewer.can_lock ? (
            <MoneySheet
              title={idea.on_itinerary ? "Move it" : "Put it on the itinerary"}
              trigger={idea.on_itinerary ? "Move" : "Put on itinerary"}
              triggerAriaLabel={idea.on_itinerary ? `Move ${idea.title}` : `Put on itinerary: ${idea.title}`}
              triggerClassName={cx(TEXT_BUTTON, !idea.on_itinerary && "font-medium text-ink")}
            >
              <PlanIdeaForm idea={idea} />
            </MoneySheet>
          ) : null}
          {board.viewer.can_lock && idea.on_itinerary ? (
            <button type="button" aria-label={`Take off the itinerary: ${idea.title}`} onClick={() => void act("unplanIdea", { optionId: idea.id })} className={TEXT_BUTTON}>
              Take off the itinerary
            </button>
          ) : null}
          {canChange ? (
            <>
              <MoneySheet title="Edit idea" trigger="Edit" triggerAriaLabel={`Edit ${idea.title}`} triggerClassName={TEXT_BUTTON}>
                <OptionForm decision={decision} option={idea} />
              </MoneySheet>
              <button
                type="button"
                aria-label={confirming ? `Yes, remove ${idea.title}` : `Remove ${idea.title}`}
                onClick={() => (confirming ? void act("removeOption", { optionId: idea.id }) : setConfirming(true))}
                onBlur={() => setConfirming(false)}
                className={cx(TEXT_BUTTON, confirming && "text-error hover:text-error")}
              >
                {confirming ? "Yes, remove" : "Remove"}
              </button>
            </>
          ) : null}
        </div>
      </div>
    </motion.li>
  );
}

/** Ask Claude for a few starter ideas. Only shown when the app has a key for it. */
function Suggest() {
  const { tripId, run, say } = usePlan();
  const [pending, setPending] = useState(false);
  const ask = async () => {
    setPending(true);
    const result = await run(() => suggestIdeasAction(tripId));
    setPending(false);
    say(result.status === "ok" ? `${result.added} ${result.added === 1 ? "idea" : "ideas"} added. They're suggestions: check them before you count on them.` : planCopy(result.status));
  };
  return (
    <motion.button type="button" disabled={pending} onClick={() => void ask()} whileTap={{ scale: 0.96 }} className={cx(ADD_BUTTON, "disabled:opacity-60")}>
      <motion.span aria-hidden animate={pending ? { rotate: 360 } : { rotate: 0 }} transition={pending ? { duration: 1, repeat: Infinity, ease: "linear" } : { duration: 0 }}>
        ✦
      </motion.span>
      {pending ? "Thinking of ideas…" : "Suggest ideas"}
    </motion.button>
  );
}

const interest = (idea: PlanOption) => idea.answers.love.length * 2 + idea.answers.fine.length - idea.answers.no.length;

/**
 * Things to do: anyone adds ideas, everyone says in, maybe or skip, and the
 * organizer and planners put the popular ones on the itinerary. Nothing here
 * is locked, because nobody has to go to everything.
 */
export function Ideas() {
  const { board } = usePlan();
  const decision = board.decisions.find((d) => d.kind === "activity") ?? null;
  const ideas = decision?.options ?? [];
  const fresh = ideas.filter((idea) => myLevel(idea, board.viewer.id) === null);
  // Planned first, then by how many want to go; the order they were added breaks ties.
  const ranked = ideas
    .map((idea, order) => ({ idea, order }))
    .sort((a, b) => Number(b.idea.on_itinerary) - Number(a.idea.on_itinerary) || interest(b.idea) - interest(a.idea) || a.order - b.order)
    .map(({ idea }) => idea);

  return (
    <section id={decision ? `decision-${decision.id}` : undefined} aria-labelledby="plan-activity" className="flex scroll-mt-20 flex-col gap-3">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="min-w-0">
          <h2 id="plan-activity" className="font-display text-xl text-ink">
            Things to do
          </h2>
          <p className="text-sm text-secondary">Anyone can add an idea. Say what you&apos;re in for; nobody has to do everything.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          {board.viewer.can_suggest ? <Suggest /> : null}
          <MoneySheet
            title="Add an idea"
            trigger={
              <>
                <PlusIcon className="h-4 w-4" /> Add an idea
              </>
            }
            triggerClassName={ADD_BUTTON}
          >
            <OptionForm decision={decision?.kind === "activity" ? decision : null} />
          </MoneySheet>
        </div>
      </div>

      {ideas.length === 0 ? (
        <p className="rounded-xl border border-dashed border-hairline px-4 py-5 text-sm text-secondary">
          No ideas yet. Add the first: a hike, a restaurant, a museum, a lazy beach day.
        </p>
      ) : null}

      <AnimatePresence initial={false}>
        {fresh.length > 0 ? (
          <motion.div key="deck" initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: "auto" }} exit={{ opacity: 0, height: 0 }} transition={{ duration: 0.3 }} className="overflow-hidden">
            <Deck ideas={fresh} />
          </motion.div>
        ) : null}
      </AnimatePresence>

      {decision && ranked.length > 0 ? (
        <ul className="grid gap-3 lg:grid-cols-2">
          <AnimatePresence initial={false}>
            {ranked.map((idea) => (
              <IdeaRow key={idea.id} idea={idea} decision={decision} />
            ))}
          </AnimatePresence>
        </ul>
      ) : null}
    </section>
  );
}
