import type { ReactNode } from "react";

import { cx } from "@/lib/cx";

/**
 * One look for the moments when there's nothing to show, or something went
 * wrong (the v0 design's "states" screen).
 */
export function StateCard({
  icon,
  title,
  children,
  action,
  tone = "calm",
}: {
  icon?: ReactNode;
  title: string;
  children?: ReactNode;
  action?: ReactNode;
  tone?: "calm" | "problem";
}) {
  return (
    <div
      className={cx(
        "flex flex-col gap-4 rounded-xl border bg-paper p-5 sm:flex-row sm:items-center sm:gap-5 sm:p-6",
        tone === "problem" ? "border-error/30" : "border-hairline",
      )}
    >
      {icon ? <div className="shrink-0">{icon}</div> : null}
      <div className="min-w-0 flex-1">
        <p className="font-display text-lg leading-tight text-ink">{title}</p>
        {children ? (
          <div className="mt-1 text-sm leading-relaxed text-secondary">{children}</div>
        ) : null}
      </div>
      {action ? <div className="shrink-0">{action}</div> : null}
    </div>
  );
}

/** The packed suitcase: no trips yet. */
export function Suitcase({ className = "h-20 w-24" }: { className?: string }) {
  return (
    <svg viewBox="0 0 120 100" aria-hidden="true" className={className} fill="none">
      <rect x="48" y="20" width="24" height="12" rx="3" stroke="#a89a82" strokeWidth="2" />
      <rect x="14" y="30" width="92" height="58" rx="6" fill="#e6d6ba" stroke="#a89a82" strokeWidth="1.5" />
      <path d="M14 49h92M14 69h92" stroke="#a89a82" strokeWidth="3" opacity="0.4" />
      <rect x="26" y="40" width="18" height="14" fill="#d9531e" opacity="0.85" transform="rotate(-8 35 47)" />
      <rect x="68" y="58" width="20" height="14" fill="#3f7a4d" opacity="0.75" transform="rotate(6 78 65)" />
      <circle cx="58" cy="62" r="8" stroke="#a89a82" strokeDasharray="2 2" />
    </svg>
  );
}
