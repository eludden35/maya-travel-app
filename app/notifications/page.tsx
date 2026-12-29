import Link from "next/link"
import { AppShell } from "@/components/jettison/app-shell"
import {
  CardIcon,
  CommentIcon,
  PaperPlaneIcon,
  PennantIcon,
  ReactionWowIcon,
} from "@/components/jettison/icons"
import { StampRingIcon } from "@/components/jettison/icons"
import { members, trips } from "@/lib/jettison-data"

type Tab = "All" | "Social" | "Trips" | "Money"

const tabs: Tab[] = ["All", "Social", "Trips", "Money"]

type NotificationRow = {
  who: typeof members.maya
  verb: string
  context?: string
  body?: string
  when: string
  glyph: "follow" | "comment" | "reaction" | "join" | "payment" | "dm"
  cta?: { primary: string; secondary?: string }
  href?: string
}

const items: NotificationRow[] = [
  {
    who: members.alex,
    verb: "followed you",
    when: "1m ago",
    glyph: "follow",
  },
  {
    who: members.jamie,
    verb: "commented on your postcard",
    body: "“Take me back to that ramen after this.”",
    when: "2h ago",
    glyph: "comment",
  },
  {
    who: members.leah,
    verb: "reacted to your postcard",
    body: "Reacted with",
    when: "3h ago",
    glyph: "reaction",
  },
  {
    who: members.evan,
    verb: "wants to join",
    context: "Big Sur Road Trip",
    when: "5h ago",
    glyph: "join",
    cta: { primary: "Review", secondary: "Decline" },
  },
  {
    who: members.alex,
    verb: "You received a payment",
    context: "Split for Palm Springs Pool House",
    body: "from Alex Kim",
    when: "Yesterday",
    glyph: "payment",
  },
  {
    who: members.maya,
    verb: "sent you a message",
    context: "about Palm Springs Pool House",
    body: "“Can't wait for this trip! See you soon.”",
    when: "Yesterday",
    glyph: "dm",
    href: "/messages",
  },
]

const rightRail = (
  <>
    {/* Unread postmark card */}
    <section className="relative rounded-xl border border-hairline bg-paper p-5 overflow-hidden">
      <StampRingIcon className="absolute -right-4 -bottom-4 h-32 w-32 text-stamp opacity-50" />
      <p className="text-xs uppercase tracking-wider text-secondary">Unread</p>
      <p className="font-display text-5xl text-ink leading-none mt-2">6</p>
      <p className="text-sm text-secondary mt-2">New notifications</p>
    </section>

    {/* Recent trips */}
    <section className="rounded-xl border border-hairline bg-paper p-4">
      <h2 className="text-sm font-medium text-ink mb-3">Recent trips</h2>
      <ul className="flex flex-col gap-3">
        {[
          { trip: trips[0], newCount: 2 },
          { trip: trips[1], newCount: 1 },
          { trip: trips[2], newCount: 2 },
        ].map(({ trip: t, newCount }) => (
          <li key={t.id} className="flex items-center gap-3">
            <div className="h-12 w-12 shrink-0 overflow-hidden rounded-md bg-card">
              <img
                src={t.cover || "/placeholder.svg"}
                alt=""
                className="h-full w-full object-cover"
              />
            </div>
            <div className="min-w-0 flex-1">
              <p className="font-display text-[15px] text-ink leading-tight truncate">
                {t.name}
              </p>
              <p className="text-xs text-secondary">{t.dateRange}</p>
            </div>
            <span className="text-[11px] text-ember font-medium shrink-0">
              {newCount} new
            </span>
          </li>
        ))}
      </ul>
      <Link
        href="/trips"
        className="mt-4 flex items-center justify-center rounded-md border border-hairline py-2.5 text-sm text-ink hover:bg-card transition-colors min-h-11"
      >
        View all trips
      </Link>
    </section>

    {/* Quick actions */}
    <section className="rounded-xl border border-hairline bg-paper p-4">
      <h2 className="text-sm font-medium text-ink mb-3">Quick actions</h2>
      <ul className="flex flex-col gap-1">
        <li>
          <button
            type="button"
            className="w-full inline-flex items-center gap-3 rounded-md px-2 py-2.5 text-sm text-body hover:bg-card min-h-11"
          >
            <span className="h-8 w-8 inline-flex items-center justify-center rounded-md bg-ember-soft text-ember">
              <PennantIcon className="h-4 w-4" />
            </span>
            Start a new trip
          </button>
        </li>
        <li>
          <button
            type="button"
            className="w-full inline-flex items-center gap-3 rounded-md px-2 py-2.5 text-sm text-body hover:bg-card min-h-11"
          >
            <span className="h-8 w-8 inline-flex items-center justify-center rounded-md bg-card text-secondary">
              <PaperPlaneIcon className="h-4 w-4" />
            </span>
            Invite friends
          </button>
        </li>
        <li>
          <button
            type="button"
            className="w-full inline-flex items-center gap-3 rounded-md px-2 py-2.5 text-sm text-body hover:bg-card min-h-11"
          >
            <span className="h-8 w-8 inline-flex items-center justify-center rounded-md bg-card text-secondary">
              <CardIcon className="h-4 w-4" />
            </span>
            Split an expense
          </button>
        </li>
      </ul>
    </section>
  </>
)

export default function NotificationsPage() {
  return (
    <AppShell
      unreadCount={3}
      rightRail={<div className="flex flex-col gap-4">{rightRail}</div>}
      mobileExtras={rightRail}
    >
      <div className="max-w-2xl xl:max-w-3xl 2xl:max-w-4xl">
        <header className="mb-5">
          <h1 className="font-display text-[28px] sm:text-3xl text-ink">
            Notifications
          </h1>
        </header>

        {/* Tabs — horizontally scrollable on mobile */}
        <nav
          aria-label="Notification filters"
          className="border-b border-hairline mb-4"
        >
          <ul className="flex items-center gap-5 sm:gap-6 overflow-x-auto -mx-4 px-4 sm:mx-0 sm:px-0 no-scrollbar">
            {tabs.map((t) => (
              <li key={t} className="shrink-0">
                <button
                  type="button"
                  aria-current={t === "All" ? "page" : undefined}
                  className={
                    t === "All"
                      ? "inline-block py-3 -mb-px border-b-2 border-ember text-ink font-medium whitespace-nowrap"
                      : "inline-block py-3 -mb-px border-b-2 border-transparent text-secondary hover:text-ink whitespace-nowrap"
                  }
                >
                  {t}
                </button>
              </li>
            ))}
          </ul>
        </nav>

        {/* List */}
        <ul className="flex flex-col gap-3">
          {items.map((n, i) => (
            <li
              key={i}
              className={
                "relative rounded-xl border border-hairline bg-paper p-3 sm:p-4 flex items-start gap-3 " +
                (n.href ? "hover:border-ember/40 transition-colors" : "")
              }
            >
              {n.href ? (
                <Link
                  href={n.href}
                  aria-label={`Open: ${n.verb}`}
                  className="absolute inset-0 rounded-xl focus-visible:outline-2 focus-visible:outline-ember"
                />
              ) : null}
              <img
                src={n.who.avatar || "/placeholder.svg"}
                alt=""
                className="h-10 w-10 rounded-full object-cover shrink-0"
              />
              <div className="min-w-0 flex-1">
                <div className="flex items-start justify-between gap-2">
                  <p className="text-sm leading-snug text-body min-w-0">
                    <span className="font-medium text-ink">{n.who.name}</span>{" "}
                    <span className="font-display text-ink">{n.verb}</span>
                    {n.context ? (
                      <>
                        {" "}
                        <span className="font-display text-ink">
                          {n.context}
                        </span>
                      </>
                    ) : null}
                  </p>
                  <span className="text-[11px] text-secondary whitespace-nowrap shrink-0 mt-0.5">
                    {n.when}
                  </span>
                </div>
                {n.body ? (
                  <p className="mt-1 text-sm text-secondary leading-relaxed inline-flex items-center gap-1.5">
                    <span>{n.body}</span>
                    {n.glyph === "reaction" ? (
                      <ReactionWowIcon className="h-4 w-4 text-ember" />
                    ) : null}
                  </p>
                ) : null}

                {n.cta ? (
                  <div className="mt-3 flex items-center gap-2">
                    <button
                      type="button"
                      className="flex-1 sm:flex-none rounded-md bg-ember px-4 py-2 text-sm font-medium text-paper hover:bg-ember/90 min-h-11"
                    >
                      {n.cta.primary}
                    </button>
                    {n.cta.secondary ? (
                      <button
                        type="button"
                        className="flex-1 sm:flex-none rounded-md border border-hairline bg-paper px-4 py-2 text-sm text-ink hover:bg-card min-h-11"
                      >
                        {n.cta.secondary}
                      </button>
                    ) : null}
                  </div>
                ) : null}
              </div>

              <NotifGlyph glyph={n.glyph} />
            </li>
          ))}
        </ul>

        <button
          type="button"
          className="mt-5 w-full rounded-md border border-hairline bg-paper py-2.5 text-sm text-ink hover:bg-card min-h-11"
        >
          View all notifications
        </button>
      </div>
    </AppShell>
  )
}

function NotifGlyph({ glyph }: { glyph: NotificationRow["glyph"] }) {
  const cls = "h-5 w-5 text-secondary shrink-0 mt-1"
  if (glyph === "follow")
    return (
      <span className="text-ember shrink-0 mt-1">
        <PennantIcon className="h-5 w-5" />
      </span>
    )
  if (glyph === "comment") return <CommentIcon className={cls} />
  if (glyph === "reaction")
    return (
      <span className="text-ember shrink-0 mt-1">
        <ReactionWowIcon className="h-5 w-5" />
      </span>
    )
  if (glyph === "payment")
    return (
      <span className="text-success shrink-0 mt-1">
        <CardIcon className="h-5 w-5" />
      </span>
    )
  if (glyph === "dm")
    return (
      <span className="text-ember shrink-0 mt-1">
        <PaperPlaneIcon className="h-5 w-5" />
      </span>
    )
  // join
  return (
    <span className="text-ember shrink-0 mt-1">
      <PennantIcon className="h-5 w-5" />
    </span>
  )
}
