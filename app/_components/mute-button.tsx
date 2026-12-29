"use client";

import { useState, useTransition } from "react";

import { muteAction, unmuteAction } from "@/app/_actions/blocks-actions";

/** Keeps someone's posts out of your feed. They aren't told. */
export function MuteButton({
  profileId,
  name,
  initiallyMuted,
}: {
  profileId: string;
  name: string;
  initiallyMuted: boolean;
}) {
  const [muted, setMuted] = useState(initiallyMuted);
  const [failed, setFailed] = useState(false);
  const [pending, start] = useTransition();

  const toggle = () =>
    start(async () => {
      setFailed(false);
      const result = muted ? await unmuteAction(profileId) : await muteAction(profileId);
      if (result.ok || result.error === "already_muting") setMuted(!muted);
      else setFailed(true);
    });

  return (
    <span className="inline-flex flex-col">
      <button
        type="button"
        disabled={pending}
        aria-pressed={muted}
        aria-label={muted ? `Unmute ${name}` : `Mute ${name}`}
        onClick={toggle}
        className="h-11 rounded-md px-3 text-sm text-secondary hover:bg-card hover:text-ink disabled:opacity-60"
      >
        {muted ? "Unmute" : "Mute"}
      </button>
      <span role="status" className="text-xs text-secondary">
        {failed ? "That didn't work. Try again." : muted ? "Out of your feed." : ""}
      </span>
    </span>
  );
}
