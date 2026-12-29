"use client";

import { useState, useTransition } from "react";

import { reactAction } from "@/app/_actions/comments-actions";
import { JoinIcon, SaveIcon, WowIcon } from "@/components/jettison/icons";
import type { ReactionKind } from "@/lib/comments";
import { cx } from "@/lib/cx";

const REACTIONS = [
  { kind: "join", label: "I'd join", icon: JoinIcon },
  { kind: "save", label: "Save", icon: SaveIcon },
  { kind: "wow", label: "Wow", icon: WowIcon },
] as const satisfies readonly { kind: ReactionKind; label: string; icon: typeof JoinIcon }[];

/** Three reactions, each on or off. They flip at once and go back if refused. */
export function ReactionBar({
  postId,
  counts,
  mine,
}: {
  postId: string;
  counts: Record<ReactionKind, number>;
  mine: string[];
}) {
  const [on, setOn] = useState(() => new Set(mine));
  const [failed, setFailed] = useState(false);
  const [, start] = useTransition();
  const started = new Set(mine);

  const toggle = (kind: ReactionKind) => {
    const next = !on.has(kind);
    const set = (value: boolean) =>
      setOn((current) => {
        const copy = new Set(current);
        if (value) copy.add(kind);
        else copy.delete(kind);
        return copy;
      });
    setFailed(false);
    set(next);
    start(async () => {
      const ok = await reactAction(postId, kind, next).catch(() => false);
      if (!ok) {
        set(!next);
        setFailed(true);
      }
    });
  };

  return (
    <div role="group" aria-label="Reactions" className="flex flex-wrap items-center gap-1.5">
      {REACTIONS.map(({ kind, label, icon: Icon }) => {
        const pressed = on.has(kind);
        const count = counts[kind] + Number(pressed) - Number(started.has(kind));
        return (
          <button
            key={kind}
            type="button"
            aria-pressed={pressed}
            aria-label={`${label}, ${count}`}
            onClick={() => toggle(kind)}
            className={cx(
              "inline-flex min-h-11 items-center gap-1.5 rounded-full border px-3 text-sm",
              pressed
                ? "border-ember bg-ember-soft text-ink"
                : "border-hairline bg-paper text-secondary hover:border-ember/40 hover:text-ink",
            )}
          >
            <Icon className={cx("h-4 w-4", pressed && "text-ember")} />
            {label}
            {count > 0 ? <span className="tabular-nums">{count}</span> : null}
          </button>
        );
      })}
      <span role="status" className="text-xs text-secondary empty:hidden">
        {failed ? "That didn't save. Try again." : ""}
      </span>
    </div>
  );
}
