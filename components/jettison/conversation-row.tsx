import Link from "next/link"
import type { Conversation } from "@/lib/dm-data"
import { cn } from "@/lib/utils"

type Props = {
  conversation: Conversation
  /** When true, applies the active/selected treatment (used inside the thread sidebar). */
  active?: boolean
  /** "comfortable" mirrors the /messages inbox row; "compact" trims paddings for the thread sidebar. */
  density?: "comfortable" | "compact"
}

export function ConversationRow({
  conversation: c,
  active = false,
  density = "comfortable",
}: Props) {
  const isCompact = density === "compact"

  return (
    <Link
      href={`/messages/${c.handle}`}
      aria-current={active ? "page" : undefined}
      className={cn(
        "flex items-center gap-3 rounded-xl border transition-colors",
        isCompact
          ? "px-2.5 py-2.5 min-h-[60px]"
          : "px-3 py-3 sm:px-4 sm:py-3.5 min-h-[68px]",
        active
          ? "border-ember/40 bg-card"
          : "border-hairline bg-paper hover:border-ember/40 hover:bg-card/40",
      )}
    >
      <img
        src={c.member.avatar || "/placeholder.svg"}
        alt=""
        className={cn(
          "rounded-full object-cover ring-1 ring-hairline shrink-0",
          isCompact ? "h-10 w-10" : "h-11 w-11 sm:h-12 sm:w-12",
        )}
      />
      <div className="min-w-0 flex-1">
        <div className="flex items-baseline justify-between gap-2">
          <p
            className={cn(
              "font-display text-ink leading-tight truncate",
              isCompact ? "text-[15px]" : "text-[15px] sm:text-base",
            )}
          >
            {c.name}
          </p>
          <span className="text-[11px] text-secondary shrink-0 whitespace-nowrap">
            {c.time}
          </span>
        </div>
        {c.tripName ? (
          <p className="text-[11px] uppercase tracking-wider text-ember mt-0.5 truncate">
            {c.tripName}
          </p>
        ) : null}
        <p
          className={cn(
            "text-sm mt-0.5 truncate",
            c.unread > 0 ? "text-ink" : "text-secondary",
          )}
        >
          {c.last}
        </p>
      </div>
      {c.unread > 0 ? (
        <span
          aria-label={`${c.unread} unread`}
          className="shrink-0 min-w-6 h-6 px-1.5 inline-flex items-center justify-center rounded-full bg-ember text-paper text-[11px] font-medium"
        >
          {c.unread}
        </span>
      ) : null}
    </Link>
  )
}
