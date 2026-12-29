"use client";

import { LayoutGroup } from "motion/react";
import type { ReactNode } from "react";

import { MoneySheet } from "@/app/trips/_components/money-sheet";
import { LockCelebration } from "@/app/trips/_components/plan/celebrate";
import { DecisionCard } from "@/app/trips/_components/plan/decision";
import { DecisionForm } from "@/app/trips/_components/plan/forms";
import { YourPlan, type PlanArea } from "@/app/trips/_components/plan/your-plan";
import { Flights } from "@/app/trips/_components/plan/flights";
import { Ideas } from "@/app/trips/_components/plan/ideas";
import { PlanProvider, usePlan } from "@/app/trips/_components/plan/use-plan";
import { BedIcon, PlusIcon } from "@/components/jettison/icons";
import type { Board, Decision } from "@/lib/plan-types";

const ADD_BUTTON =
  "inline-flex min-h-11 shrink-0 items-center gap-2 rounded-md border border-hairline bg-paper px-4 text-sm font-medium text-ink hover:bg-card";

/** One part of the plan: its decisions, and for planners a way to open another. */
export function Area({
  kind,
  title,
  blurb,
  icon,
  add,
  openId,
  onOpen,
}: {
  kind: Decision["kind"];
  title: string;
  blurb: string;
  icon: ReactNode;
  add: string;
  openId: string | null;
  onOpen: (id: string | null) => void;
}) {
  const { board } = usePlan();
  const decisions = board.decisions.filter((d) => d.kind === kind);
  return (
    <section aria-labelledby={`plan-${kind}`} className="flex flex-col gap-3">
      <div className="flex items-end justify-between gap-3">
        <div className="min-w-0">
          <h2 id={`plan-${kind}`} className="font-display text-xl text-ink">
            {title}
          </h2>
          <p className="text-sm text-secondary">{blurb}</p>
        </div>
        {board.viewer.can_lock ? (
          <MoneySheet
            title={add}
            trigger={
              <>
                <PlusIcon className="h-4 w-4" /> {decisions.length === 0 ? add : "Another"}
              </>
            }
            triggerAriaLabel={decisions.length === 0 ? add : `Another: ${add.toLowerCase()}`}
            triggerClassName={ADD_BUTTON}
          >
            <DecisionForm kind={kind} />
          </MoneySheet>
        ) : null}
      </div>
      {decisions.length === 0 ? (
        <p className="rounded-xl border border-dashed border-hairline px-4 py-5 text-sm text-secondary">
          {board.viewer.can_lock
            ? "Nothing here yet. Open a decision, add a few options, and let everyone weigh in."
            : "Nothing to decide here yet. The organizer or a planner opens it, then you say what you'd like."}
        </p>
      ) : (
        <LayoutGroup id={kind}>
          <ul className="flex flex-col gap-3">
            {decisions.map((decision) => (
              <DecisionCard
                key={decision.id}
                decision={decision}
                icon={icon}
                open={openId === decision.id}
                onToggle={() => onOpen(openId === decision.id ? null : decision.id)}
              />
            ))}
          </ul>
        </LayoutGroup>
      )}
    </section>
  );
}

const AREAS: PlanArea[] = [
  { kind: "stay", label: "Stays", unit: "decided" },
  { kind: "activity", label: "Ideas", unit: "answered by you" },
  { kind: "flights", label: "Flights", unit: "people have said how they're arriving" },
];

function Sections() {
  const { openId, setOpenId } = usePlan();
  return (
    <div className="flex flex-col gap-8">
      <YourPlan areas={AREAS} />
      <Area
        kind="stay"
        title="Where to stay"
        blurb="One decision for each stop. Anyone can add a place."
        icon={<BedIcon />}
        add="Add a stay decision"
        openId={openId}
        onOpen={setOpenId}
      />
      <Ideas />
      <Flights />
    </div>
  );
}

/** The Plan tab: the trip's decisions, kept up to date while it's open. */
export function PlanBoard({ tripId, initial, today }: { tripId: string; initial: Board; today: string }) {
  return (
    <PlanProvider tripId={tripId} initial={initial} today={today}>
      <Sections />
      <LockCelebration />
    </PlanProvider>
  );
}
