"use client";

import { motion } from "motion/react";
import { useId, useRef, useState, type FormEvent, type ReactNode } from "react";

import { previewLinkAction } from "@/app/_actions/plan-actions";
import { useFinishSheet } from "@/app/trips/_components/money-sheet";
import { usePlan } from "@/app/trips/_components/plan/use-plan";
import { currencySymbol, parseMoney, toMoneyInput } from "@/lib/money";
import { MODES, planCopy, type Decision, type Mode, type PlanOption } from "@/lib/plan-types";

const FIELD =
  "h-12 w-full min-w-0 rounded-md border border-hairline bg-paper px-3 font-normal text-ink placeholder:text-secondary/70 focus-visible:outline-2 focus-visible:outline-ember";
const LABEL = "flex min-w-0 flex-col gap-1.5 text-sm font-medium text-ink";
const SUBMIT = "h-12 rounded-md bg-ember-deep font-medium text-paper hover:bg-ember-deep/90 disabled:opacity-60";

const KIND_COPY = {
  stay: { title: "Where we stay in Lisbon", start: "Check-in", end: "Check-out", noun: "stay" },
  transport: { title: "Airport to the house", start: "From", end: "Until", noun: "ride" },
  activity: { title: "Things to do", start: "From", end: "Until", noun: "idea" },
} as const;

function Problem({ children }: { children: ReactNode }) {
  return children ? (
    <p role="alert" className="text-sm text-error">
      {children}
    </p>
  ) : null;
}

/** Open a decision, or change its name and dates. Lives inside a sheet. */
export function DecisionForm({ kind, decision }: { kind: Decision["kind"]; decision?: Decision }) {
  const { tripId, board, act, setOpenId } = usePlan();
  const finish = useFinishSheet();
  const copy = KIND_COPY[kind];
  const [values, setValues] = useState({
    title: decision?.title ?? "",
    startDate: decision?.start_date ?? (kind === "stay" ? (board.trip.start_date ?? "") : ""),
    endDate: decision?.end_date ?? (kind === "stay" ? (board.trip.end_date ?? "") : ""),
    decideBy: decision?.decide_by ?? "",
  });
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const field = (name: keyof typeof values) => ({
    name,
    value: values[name],
    onChange: (event: { target: { value: string } }) => setValues((v) => ({ ...v, [name]: event.target.value })),
  });

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setPending(true);
    const args = { ...values, startDate: values.startDate || null, endDate: values.endDate || null, decideBy: values.decideBy || null };
    const result = decision
      ? await act("updateDecision", { decisionId: decision.id, ...args })
      : await act("createDecision", { tripId, kind, ...args });
    setPending(false);
    if (result.status === "ok") {
      if (result.id) setOpenId(result.id);
      finish(decision ? "Saved." : "Decision opened.");
    }
    else setError(planCopy(result.status));
  };

  return (
    <form onSubmit={submit} noValidate className="flex flex-col gap-5 px-6 pt-5 pb-6">
      <label className={LABEL}>
        What are you deciding?
        <input {...field("title")} type="text" maxLength={80} autoComplete="off" placeholder={copy.title} className={FIELD} />
      </label>
      <div className="grid grid-cols-2 gap-3">
        <label className={LABEL}>
          {copy.start}
          <input {...field("startDate")} type="date" className={FIELD} />
        </label>
        <label className={LABEL}>
          {copy.end}
          <input {...field("endDate")} type="date" className={FIELD} />
        </label>
      </div>
      <label className={LABEL}>
        Decide by
        <input {...field("decideBy")} type="date" className={FIELD} />
        <span className="text-xs font-normal text-secondary">
          Optional. People who haven&apos;t answered get a reminder two days before.
        </span>
      </label>
      <Problem>{error}</Problem>
      <button type="submit" disabled={pending} className={SUBMIT}>
        {pending ? "Saving…" : decision ? "Save changes" : "Open the decision"}
      </button>
    </form>
  );
}

type Preview = { state: "idle" | "reading" | "found" | "nothing"; id: string | null; image: string | null };

/**
 * Add an option, or change one. Pasting a link fills in the title and the
 * picture when the site allows it; typing them always works.
 */
export function OptionForm({ decision, option }: { decision: Decision | null; option?: PlanOption }) {
  const { tripId, board, currency, act } = usePlan();
  const finish = useFinishSheet();
  const id = useId();
  const kind = decision?.kind ?? "activity";
  const [values, setValues] = useState({
    url: option?.url ?? "",
    title: option?.title ?? "",
    price: option?.price != null ? toMoneyInput(option.price, currency) : "",
    note: option?.note ?? "",
    seats: option?.seats != null ? String(option.seats) : "",
    driverId: option?.driver_id ?? "",
  });
  const [mode, setMode] = useState<Mode | null>((option?.mode as Mode | null) ?? null);
  const ride = kind === "transport";
  const drives = mode === "rental" || mode === "other";
  const [preview, setPreview] = useState<Preview>({ state: "idle", id: null, image: option?.image_url ?? null });
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const lastRead = useRef(option?.url ?? "");
  const set = (name: keyof typeof values) => (event: { target: { value: string } }) =>
    setValues((v) => ({ ...v, [name]: event.target.value }));

  const readLink = async (raw: string) => {
    const url = raw.trim();
    if (option || url === lastRead.current || !/^https:\/\/\S+\.\S+/.test(url)) return;
    lastRead.current = url;
    setPreview((p) => ({ ...p, state: "reading" }));
    const found = await previewLinkAction(url);
    if (lastRead.current !== url) return;
    if (found.status !== "ok") {
      setPreview({ state: "nothing", id: null, image: null });
      return;
    }
    setPreview({ state: "found", id: found.preview_id, image: found.image_url });
    // Never over something they typed.
    setValues((v) => (v.title.trim() === "" && found.title ? { ...v, title: found.title } : v));
  };

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    let price: number | null = null;
    if (values.price.trim() !== "") {
      const parsed = parseMoney(values.price, currency);
      if (!parsed.ok || parsed.amount < 1) {
        setError(planCopy("invalid_price"));
        return;
      }
      price = parsed.amount;
    }
    if (ride && mode === null) {
      setError(planCopy("invalid_mode"));
      return;
    }
    const seats = values.seats.trim() === "" ? null : Number(values.seats);
    if (seats !== null && !(Number.isInteger(seats) && seats >= 1 && seats <= 60)) {
      setError(planCopy("invalid_seats"));
      return;
    }
    setPending(true);
    const rideFields = ride ? { mode, seats, driverId: drives ? values.driverId || null : null } : {};
    const fields = { title: values.title, url: values.url.trim() || null, price, note: values.note || null, ...rideFields };
    const result = option
      ? await act("updateOption", { optionId: option.id, mode: option.mode, seats: option.seats, driverId: option.driver_id, ...fields, date: option.date, time: option.time, place: option.place })
      : await act("addOption", { ...(decision ? { decisionId: decision.id } : { tripId }), previewId: preview.id, ...fields });
    setPending(false);
    if (result.status === "ok") finish(option ? "Saved." : kind === "activity" ? "Idea added." : "Option added.");
    else setError(planCopy(result.status));
  };

  return (
    <form onSubmit={submit} noValidate className="flex flex-col gap-5 px-6 pt-5 pb-6">
      {ride ? (
        <fieldset className="flex flex-col gap-2">
          <legend className="mb-2 text-sm font-medium text-ink">How would you get there?</legend>
          <div className="grid grid-cols-2 gap-2">
            {MODES.map((m) => (
              <label
                key={m.id}
                className="relative flex min-h-14 cursor-pointer flex-col justify-center rounded-lg border border-hairline px-3 py-2 text-sm has-checked:border-ember-deep has-focus-visible:outline-2 has-focus-visible:outline-ember"
              >
                {mode === m.id ? <motion.span layoutId={`${id}-mode`} transition={{ type: "spring", stiffness: 420, damping: 30 }} className="absolute inset-0 rounded-lg bg-ember-soft" /> : null}
                <span className="relative font-medium text-ink">{m.label}</span>
                <span className="relative text-xs font-normal text-secondary">{m.hint}</span>
                {/* Over the whole tile, so a tap anywhere picks it. */}
                <input type="radio" name="mode" value={m.id} checked={mode === m.id} onChange={() => setMode(m.id)} className="absolute inset-0 cursor-pointer opacity-0" />
              </label>
            ))}
          </div>
        </fieldset>
      ) : null}
      <label className={LABEL}>
        <span>
          Link <span className="font-normal text-secondary">(optional)</span>
        </span>
        <input
          type="url"
          name="url"
          inputMode="url"
          autoComplete="off"
          placeholder="https://"
          value={values.url}
          onChange={set("url")}
          onBlur={(event) => void readLink(event.target.value)}
          onPaste={(event) => void readLink(event.clipboardData.getData("text"))}
          aria-describedby={`${id}-link`}
          className={FIELD}
        />
        <span id={`${id}-link`} role="status" className="text-xs font-normal text-secondary">
          {preview.state === "reading"
            ? "Reading the link…"
            : preview.state === "found"
              ? "Filled in from the link. Change anything you like."
              : preview.state === "nothing"
                ? "That site didn't share its details. Type them below."
                : `Paste a listing and we'll fill in what we can.`}
        </span>
      </label>
      {preview.image ? (
        // eslint-disable-next-line @next/next/no-img-element -- a copy kept in our own storage
        <img src={preview.image} alt="" className="h-32 w-full rounded-md object-cover" />
      ) : null}
      <label className={LABEL}>
        Name
        <input
          type="text"
          name="title"
          maxLength={80}
          autoComplete="off"
          placeholder={kind === "stay" ? "Canal-side loft" : ride ? (MODES.find((m) => m.id === mode)?.example ?? "Rental van") : "Sunset boat tour"}
          value={values.title}
          onChange={set("title")}
          className={FIELD}
        />
      </label>
      <label className={LABEL}>
        <span>
          {kind === "activity" ? "Rough cost for the group" : "Total price for the group"} <span className="font-normal text-secondary">in {currency} (optional)</span>
        </span>
        <span className="relative">
          <span aria-hidden="true" className="absolute top-1/2 left-3 -translate-y-1/2 text-secondary">
            {currencySymbol(currency)}
          </span>
          <input
            type="text"
            name="price"
            inputMode="decimal"
            autoComplete="off"
            placeholder="0.00"
            value={values.price}
            onChange={set("price")}
            className={`${FIELD} pl-8 font-mono tabular-nums`}
          />
        </span>
      </label>
      {ride && mode !== "walk" ? (
        <div className="grid grid-cols-2 gap-3">
          <label className={LABEL}>
            <span>
              Seats <span className="font-normal text-secondary">(optional)</span>
            </span>
            <input type="text" name="seats" inputMode="numeric" autoComplete="off" placeholder="5" value={values.seats} onChange={set("seats")} className={FIELD} />
          </label>
          {drives ? (
            <label className={LABEL}>
              <span>
                Who drives <span className="font-normal text-secondary">(optional)</span>
              </span>
              <select name="driverId" value={values.driverId} onChange={set("driverId")} className={FIELD}>
                <option value="">Not decided</option>
                {board.members.map((m: { id: string; display_name: string }) => (
                  <option key={m.id} value={m.id}>
                    {m.display_name}
                  </option>
                ))}
              </select>
            </label>
          ) : null}
        </div>
      ) : null}
      <label className={LABEL}>
        <span>
          Note <span className="font-normal text-secondary">(optional)</span>
        </span>
        <textarea
          name="note"
          rows={3}
          maxLength={500}
          value={values.note}
          onChange={set("note")}
          className={`${FIELD} h-auto py-2 leading-relaxed`}
        />
      </label>
      <Problem>{error}</Problem>
      <button type="submit" disabled={pending} className={SUBMIT}>
        {pending ? "Saving…" : option ? "Save changes" : kind === "activity" ? "Add idea" : "Add option"}
      </button>
    </form>
  );
}
