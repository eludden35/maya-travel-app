"use client";

import Link from "next/link";
import {
  createContext,
  useCallback,
  useContext,
  useId,
  useRef,
  useState,
  useTransition,
  type ReactNode,
} from "react";

import { listMyTripsAction, type TripChoice } from "@/app/_actions/trip-choices-actions";
import {
  CloseIcon,
  ForwardIcon,
  PhotoIcon,
  ReceiptIcon,
  TripsIcon,
} from "@/components/jettison/icons";
import { TripCover } from "@/components/jettison/trip-cover";

const OpenCreate = createContext<() => void>(() => {});

type Kind = "postcard" | "expense";
const CHOOSE: Record<Kind, { title: string; hint: string; href: (tripId: string) => string }> = {
  postcard: {
    title: "Write a postcard",
    hint: "Which trip is it from?",
    href: (id) => `/compose?trip=${id}`,
  },
  expense: {
    title: "Split an expense",
    hint: "Which trip was it on?",
    href: (id) => `/trips/${id}/expenses/new`,
  },
};

/**
 * The Create menu and its "which trip?" step, opened from the side rail or
 * the tab bar. One native modal <dialog>: showModal() traps focus, Escape
 * closes it and focus returns to the button. Trips load when they're asked
 * for, so no page carries the list.
 */
export function CreateFlow({ children }: { children: ReactNode }) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [kind, setKind] = useState<Kind | null>(null);
  const [trips, setTrips] = useState<TripChoice[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [loading, startLoading] = useTransition();
  const titleId = useId();

  const open = useCallback(() => {
    setKind(null);
    dialogRef.current?.showModal();
  }, []);
  const close = () => dialogRef.current?.close();

  const choose = (next: Kind) => {
    setKind(next);
    setFailed(false);
    setTrips(null);
    startLoading(async () => {
      const result = await listMyTripsAction();
      if (result === null) setFailed(true);
      else setTrips(result);
    });
  };

  return (
    <OpenCreate value={open}>
      {children}
      <dialog
        ref={dialogRef}
        aria-labelledby={titleId}
        onClick={(event) => {
          if (event.target === dialogRef.current) close();
        }}
        className="animate-sheet-up m-0 mt-auto max-h-[85dvh] w-full max-w-none overflow-y-auto rounded-t-2xl bg-paper text-ink backdrop:bg-ink/40 sm:m-auto sm:max-w-sm sm:rounded-2xl"
      >
        <div className="flex flex-col gap-2 p-4 pb-[max(env(safe-area-inset-bottom),1rem)]">
          <header className="flex items-center justify-between gap-3 pl-2">
            <h2 id={titleId} className="font-display text-xl leading-tight">
              {kind ? CHOOSE[kind].title : "Create"}
            </h2>
            <button
              type="button"
              aria-label="Close"
              onClick={close}
              className="inline-flex h-11 w-11 items-center justify-center rounded-full text-secondary hover:bg-card hover:text-ink"
            >
              <CloseIcon />
            </button>
          </header>

          {kind === null ? (
            <ul className="flex flex-col">
              <li>
                <Link href="/trips/new" onClick={close} className={ROW}>
                  <Choice icon={<TripsIcon />} title="Start a trip" sub="Plan it and invite your crew" />
                </Link>
              </li>
              <li>
                <button type="button" onClick={() => choose("postcard")} className={ROW}>
                  <Choice icon={<PhotoIcon />} title={CHOOSE.postcard.title} sub="Share photos from a trip" />
                </button>
              </li>
              <li>
                <button type="button" onClick={() => choose("expense")} className={ROW}>
                  <Choice icon={<ReceiptIcon />} title={CHOOSE.expense.title} sub="Add what was spent" />
                </button>
              </li>
            </ul>
          ) : (
            <div aria-live="polite" aria-busy={loading} className="flex flex-col gap-1">
              <p className="px-2 pb-1 text-sm text-secondary">{CHOOSE[kind].hint}</p>
              {failed ? (
                <p role="alert" className="px-2 py-3 text-sm text-error">
                  Your trips didn&apos;t load. Close this and try again.
                </p>
              ) : trips === null ? (
                <p className="px-2 py-3 text-sm text-secondary">Loading your trips…</p>
              ) : trips.length === 0 ? (
                <p className="px-2 py-3 text-sm text-secondary">
                  You&apos;re not on a trip yet.{" "}
                  <Link href="/trips/new" onClick={close} className="text-ink underline underline-offset-4">
                    Start one
                  </Link>
                </p>
              ) : (
                <ul className="flex flex-col">
                  {trips.map((trip) => (
                    <li key={trip.id}>
                      <Link href={CHOOSE[kind].href(trip.id)} onClick={close} className={ROW}>
                        <span className="h-11 w-11 shrink-0 overflow-hidden rounded-md">
                          <TripCover tripId={trip.id} src={trip.coverUrl} />
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="block truncate font-display text-base leading-tight">
                            {trip.name}
                          </span>
                          <span className="block text-xs text-secondary">{trip.dates}</span>
                        </span>
                        <ForwardIcon className="h-4 w-4 shrink-0 text-secondary" />
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}
        </div>
      </dialog>
    </OpenCreate>
  );
}

const ROW =
  "flex min-h-14 w-full items-center gap-3 rounded-lg px-2 py-2 text-left hover:bg-card";

function Choice({ icon, title, sub }: { icon: ReactNode; title: string; sub: string }) {
  return (
    <>
      <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-md border border-hairline bg-card">
        {icon}
      </span>
      <span className="min-w-0">
        <span className="block font-display text-base leading-tight">{title}</span>
        <span className="block text-xs text-secondary">{sub}</span>
      </span>
    </>
  );
}

export function CreateButton({
  className,
  children,
}: {
  className: string;
  children: ReactNode;
}) {
  return (
    <button type="button" aria-haspopup="dialog" onClick={useContext(OpenCreate)} className={className}>
      {children}
    </button>
  );
}
