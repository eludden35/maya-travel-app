"use client";

import { AnimatePresence, motion } from "motion/react";
import { useEffect, useId, useRef, useState, type FormEvent } from "react";

import { MoneySheet, useFinishSheet } from "@/app/trips/_components/money-sheet";
import { SPRING } from "@/app/trips/_components/plan/option";
import { usePlan } from "@/app/trips/_components/plan/use-plan";
import { Avatar } from "@/components/jettison/avatar";
import { OutLinkIcon, PlaneIcon, PlusIcon } from "@/components/jettison/icons";
import { cx } from "@/lib/cx";
import { arrivalFit, flightSearchUrl, onRadar, type AirportInfo, type FlightRow, type FlightTarget } from "@/lib/flights";
import { formatMomentTime } from "@/lib/moment-days";
import { planCopy, shortDay } from "@/lib/plan-types";

const ADD_BUTTON =
  "inline-flex min-h-11 shrink-0 items-center gap-2 rounded-md border border-hairline bg-paper px-4 text-sm font-medium text-ink hover:bg-card";
const TEXT_BUTTON = "inline-flex h-11 items-center rounded-md px-3 text-sm text-secondary hover:bg-card hover:text-ink";
const FIELD =
  "h-12 w-full min-w-0 rounded-md border border-hairline bg-paper px-3 font-normal text-ink placeholder:text-secondary/70 focus-visible:outline-2 focus-visible:outline-ember";
const LABEL = "flex min-w-0 flex-col gap-1.5 text-sm font-medium text-ink";
const SUBMIT = "h-12 rounded-md bg-ember-deep font-medium text-paper hover:bg-ember-deep/90 disabled:opacity-60";
const LINK = "inline-flex min-h-11 items-center gap-1 text-sm text-ink underline decoration-ember underline-offset-4";

type Picked = { code: string; label: string } | null;
const labelOf = (a: AirportInfo) => `${a.code} · ${a.city || a.name}`;

/**
 * Pick an airport by typing a city, a name or a code. The list comes from
 * the server a few letters at a time.
 */
function AirportPicker({ label, value, onChange }: { label: string; value: Picked; onChange: (next: Picked) => void }) {
  const id = useId();
  const [text, setText] = useState(value?.label ?? "");
  const [found, setFound] = useState<AirportInfo[]>([]);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const asked = useRef("");

  useEffect(() => {
    const query = text.trim();
    if (query.length < 2 || query === value?.label) return;
    const timer = setTimeout(async () => {
      asked.current = query;
      try {
        const response = await fetch(`/api/airports?q=${encodeURIComponent(query)}`);
        const rows = response.ok ? ((await response.json()) as AirportInfo[]) : [];
        if (asked.current !== query) return;
        setFound(rows);
        setActive(0);
        setOpen(true);
      } catch {
        // Offline: the field keeps what was typed and the form says to pick from the list.
      }
    }, 180);
    return () => clearTimeout(timer);
  }, [text, value?.label]);

  const pick = (airport: AirportInfo) => {
    const next = { code: airport.code, label: labelOf(airport) };
    onChange(next);
    setText(next.label);
    setOpen(false);
  };

  return (
    <div className={cx(LABEL, "relative")}>
      <label htmlFor={id}>{label}</label>
      <input
        id={id}
        type="text"
        role="combobox"
        aria-expanded={open && found.length > 0}
        aria-controls={`${id}-list`}
        aria-autocomplete="list"
        aria-activedescendant={open && found[active] ? `${id}-${found[active].code}` : undefined}
        autoComplete="off"
        placeholder="City or code"
        value={text}
        onChange={(event) => {
          setText(event.target.value);
          if (value) onChange(null);
        }}
        onKeyDown={(event) => {
          if (event.key === "Enter" && open && found[active]) {
            event.preventDefault();
            pick(found[active]);
          } else if ((event.key === "ArrowDown" || event.key === "ArrowUp") && open && found.length > 0) {
            event.preventDefault();
            setActive((i) => (i + (event.key === "ArrowDown" ? 1 : found.length - 1)) % found.length);
          } else if (event.key === "Escape" && open) {
            event.stopPropagation();
            setOpen(false);
          }
        }}
        onBlur={() => setTimeout(() => setOpen(false), 150)}
        className={cx(FIELD, value && "font-medium")}
      />
      <ul id={`${id}-list`} role="listbox" aria-label={`${label} matches`} className={cx("absolute top-full right-0 left-0 z-10 mt-1 max-h-56 overflow-y-auto rounded-md border border-hairline bg-paper shadow-lg", !(open && found.length > 0) && "hidden")}>
        {found.map((airport, i) => (
          // Focus stays in the field; the arrow keys move through these.
          <li
            key={airport.code}
            id={`${id}-${airport.code}`}
            role="option"
            aria-selected={i === active}
            onMouseDown={(event) => event.preventDefault()}
            onClick={() => pick(airport)}
            className={cx("flex min-h-11 w-full cursor-pointer items-center gap-2 px-3 text-left text-sm font-normal hover:bg-card", i === active && "bg-card")}
          >
            <span className="w-10 shrink-0 font-mono font-medium text-ink">{airport.code}</span>
            <span className="min-w-0 truncate text-body">
              {airport.city || airport.name}
              <span className="text-secondary">
                {" "}
                · {airport.name}, {airport.country}
              </span>
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

function Problem({ children }: { children: string | null }) {
  return children ? (
    <p role="alert" className="text-sm text-error">
      {children}
    </p>
  ) : null;
}

const picked = (code: string | null | undefined, airports: Record<string, AirportInfo>): Picked =>
  code ? { code, label: airports[code] ? labelOf(airports[code]) : code } : null;

/** Where and when planners suggest everyone lands. Lives inside a sheet. */
function TargetForm({ target }: { target: FlightTarget | null }) {
  const { tripId, board, act } = usePlan();
  const finish = useFinishSheet();
  const [airport, setAirport] = useState<Picked>(picked(target?.airport, board.airports ?? {}));
  const [values, setValues] = useState({
    arriveDate: target?.arrive_date ?? board.trip.start_date ?? "",
    arriveFrom: target?.arrive_from ?? "",
    arriveTo: target?.arrive_to ?? "",
    departDate: target?.depart_date ?? board.trip.end_date ?? "",
  });
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const field = (name: keyof typeof values) => ({ name, value: values[name], onChange: (event: { target: { value: string } }) => setValues((v) => ({ ...v, [name]: event.target.value })) });
  const save = async (code: string) => {
    setPending(true);
    const result = await act("setTarget", { tripId, airport: code, arriveDate: values.arriveDate || null, arriveFrom: values.arriveFrom || null, arriveTo: values.arriveTo || null, departDate: values.departDate || null });
    setPending(false);
    if (result.status === "ok") finish(code ? "Saved." : "Cleared.");
    else setError(planCopy(result.status));
  };
  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (!airport) setError("Pick the airport from the list.");
    else void save(airport.code);
  };
  return (
    <form onSubmit={submit} noValidate className="flex flex-col gap-5 px-6 pt-5 pb-6">
      <p className="text-sm text-secondary">A suggestion so people can share rides and nobody waits alone. Anyone can still land when it suits them.</p>
      <AirportPicker label="Land at" value={airport} onChange={setAirport} />
      <label className={LABEL}>
        Arrival day
        <input {...field("arriveDate")} type="date" className={FIELD} />
      </label>
      <div className="grid grid-cols-2 gap-3">
        <label className={LABEL}>
          <span>
            Land after <span className="font-normal text-secondary">(optional)</span>
          </span>
          <input {...field("arriveFrom")} type="time" className={FIELD} />
        </label>
        <label className={LABEL}>
          <span>
            Land before <span className="font-normal text-secondary">(optional)</span>
          </span>
          <input {...field("arriveTo")} type="time" className={FIELD} />
        </label>
      </div>
      <label className={LABEL}>
        Flying home on
        <input {...field("departDate")} type="date" className={FIELD} />
      </label>
      <Problem>{error}</Problem>
      <button type="submit" disabled={pending} className={SUBMIT}>
        {pending ? "Saving…" : "Save the suggestion"}
      </button>
      {target ? (
        <button type="button" disabled={pending} onClick={() => void save("")} className={cx(TEXT_BUTTON, "self-center")}>
          Clear the suggestion
        </button>
      ) : null}
    </form>
  );
}

/** Your own flight there or home, or that you're going another way. Lives inside a sheet. */
function FlightForm({ direction, flight }: { direction: "arrive" | "depart"; flight: FlightRow | null }) {
  const { tripId, board, act } = usePlan();
  const finish = useFinishSheet();
  const airports = board.airports ?? {};
  const target: FlightTarget | null = board.flights.target;
  const arriving = direction === "arrive";
  const home = picked(board.viewer.home_airport, airports);
  const there = picked(target?.airport, airports);
  const [own, setOwn] = useState(flight?.own ?? false);
  const [from, setFrom] = useState<Picked>(flight?.from ? picked(flight.from, airports) : arriving ? home : there);
  const [to, setTo] = useState<Picked>(flight?.to ? picked(flight.to, airports) : arriving ? there : home);
  const [values, setValues] = useState({
    date: flight?.date ?? (arriving ? (target?.arrive_date ?? board.trip.start_date) : (target?.depart_date ?? board.trip.end_date)) ?? "",
    time: flight?.time ?? "",
    flightNo: flight?.flight_no ?? "",
    note: flight?.note ?? "",
  });
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const field = (name: keyof typeof values) => ({ name, value: values[name], onChange: (event: { target: { value: string } }) => setValues((v) => ({ ...v, [name]: event.target.value })) });

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (!own && (!from || !to)) {
      setError("Pick both airports from the list.");
      return;
    }
    setPending(true);
    const result = await act("saveFlight", {
      tripId,
      direction,
      own,
      from: from?.code ?? null,
      to: to?.code ?? null,
      date: values.date || null,
      time: values.time || null,
      flightNo: values.flightNo || null,
      note: values.note || null,
    });
    setPending(false);
    if (result.status === "ok") finish("Saved.");
    else setError(planCopy(result.status));
  };

  return (
    <form onSubmit={submit} noValidate className="flex flex-col gap-5 px-6 pt-5 pb-6">
      <label className="flex min-h-11 items-center gap-3 text-sm text-ink">
        <input type="checkbox" checked={own} onChange={(event) => setOwn(event.target.checked)} className="h-5 w-5 accent-ember-deep" />
        I&apos;m not flying: I&apos;ll get {arriving ? "there" : "home"} another way
      </label>
      {own ? null : (
        <>
          <div className="grid grid-cols-2 gap-3">
            <AirportPicker label="From" value={from} onChange={setFrom} />
            <AirportPicker label="To" value={to} onChange={setTo} />
          </div>
          {from && to ? (
            <a
              href={flightSearchUrl(from.code, to.code, values.date || null, arriving ? (target?.depart_date ?? board.trip.end_date ?? null) : null)}
              target="_blank"
              rel="noopener noreferrer"
              className={cx(LINK, "self-start")}
            >
              Search {from.code} to {to.code} on Google Flights <OutLinkIcon className="h-3.5 w-3.5" />
              <span className="sr-only"> in a new tab</span>
            </a>
          ) : null}
          <div className="grid grid-cols-2 gap-3">
            <label className={LABEL}>
              {arriving ? "Lands on" : "Leaves on"}
              <input {...field("date")} type="date" className={FIELD} />
            </label>
            <label className={LABEL}>
              <span>
                {arriving ? "Lands at" : "Leaves at"} <span className="font-normal text-secondary">(optional)</span>
              </span>
              <input {...field("time")} type="time" className={FIELD} />
            </label>
          </div>
          <label className={LABEL}>
            <span>
              Flight number <span className="font-normal text-secondary">(optional)</span>
            </span>
            <input {...field("flightNo")} type="text" maxLength={8} autoComplete="off" autoCapitalize="characters" placeholder="DL 190" className={cx(FIELD, "font-mono uppercase")} />
          </label>
        </>
      )}
      <label className={LABEL}>
        <span>
          Note <span className="font-normal text-secondary">(optional)</span>
        </span>
        <input {...field("note")} type="text" maxLength={200} autoComplete="off" placeholder={own ? "Driving down from Rome" : "Happy to share a ride from the airport"} className={FIELD} />
      </label>
      <Problem>{error}</Problem>
      <button type="submit" disabled={pending} className={SUBMIT}>
        {pending ? "Saving…" : "Save"}
      </button>
    </form>
  );
}

const W = 320;
const H = 230;
const R = 96;

/**
 * Where everyone is flying in from: a round map centred on the destination,
 * true direction, distance squashed so near and far both fit. Decoration with
 * a text summary; the list below has every detail.
 */
function Radar({ center, origins }: { center: AirportInfo; origins: { airport: AirportInfo; people: number }[] }) {
  const far = Math.max(...origins.map(({ airport }) => onRadar(center, airport, Infinity).km), 1);
  const points = origins.map(({ airport, people }) => {
    const at = onRadar(center, airport, far);
    return { airport, people, x: W / 2 + at.x * R, y: H / 2 + at.y * R, km: at.km };
  });
  const summary = points.map((p) => `${p.people} from ${p.airport.city || p.airport.code}, ${Math.round(p.km / 10) * 10} km`).join("; ");
  return (
    <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`Flying in to ${center.city || center.code}: ${summary}.`} className="mx-auto w-full max-w-md">
      {[1, 0.66, 0.33].map((ring, i) => (
        <motion.circle
          key={ring}
          cx={W / 2}
          cy={H / 2}
          r={R * ring}
          fill="none"
          strokeDasharray="2 5"
          className="stroke-stamp"
          initial={{ scale: 0.6, opacity: 0 }}
          animate={{ scale: 1, opacity: 0.8 }}
          transition={{ duration: 0.6, delay: i * 0.08, ease: "easeOut" }}
          style={{ transformOrigin: `${W / 2}px ${H / 2}px` }}
        />
      ))}
      <AnimatePresence>
        {points.map((p, i) => {
          // Bow each route sideways, like a flight path on a wall map.
          const [mx, my] = [(p.x + W / 2) / 2, (p.y + H / 2) / 2];
          const [dx, dy] = [W / 2 - p.x, H / 2 - p.y];
          const path = `M ${p.x} ${p.y} Q ${mx - dy * 0.22} ${my + dx * 0.22} ${W / 2} ${H / 2}`;
          const left = p.x < W / 2;
          return (
            <motion.g key={p.airport.code} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
              <motion.path
                d={path}
                fill="none"
                strokeWidth={1.5 + Math.min(p.people, 4) * 0.5}
                strokeLinecap="round"
                className="stroke-ember-deep"
                initial={{ pathLength: 0 }}
                animate={{ pathLength: 1 }}
                transition={{ duration: 1.1, delay: 0.25 + i * 0.18, ease: "easeInOut" }}
              />
              <motion.circle cx={p.x} cy={p.y} r={4} className="fill-ink" initial={{ scale: 0 }} animate={{ scale: 1 }} transition={{ ...SPRING, delay: 0.15 + i * 0.18 }} style={{ transformOrigin: `${p.x}px ${p.y}px` }} />
              <text x={p.x + (left ? -8 : 8)} y={p.y + 4} textAnchor={left ? "end" : "start"} className="fill-ink font-mono text-[11px] font-medium">
                {p.airport.code}
                {p.people > 1 ? ` ×${p.people}` : ""}
              </text>
            </motion.g>
          );
        })}
      </AnimatePresence>
      <motion.circle cx={W / 2} cy={H / 2} r={7} className="fill-ember-deep" animate={{ scale: [1, 1.35, 1] }} transition={{ duration: 2.2, repeat: Infinity, ease: "easeInOut" }} style={{ transformOrigin: `${W / 2}px ${H / 2}px` }} />
      <text x={W / 2} y={H / 2 + 22} textAnchor="middle" className="fill-ink font-mono text-[11px] font-semibold">
        {center.code}
      </text>
    </svg>
  );
}

const when = (flight: FlightRow) => [flight.date ? shortDay(flight.date) : null, flight.time ? formatMomentTime(flight.time) : null].filter(Boolean).join(", ");

/** One person's way there (and home, when they've said). */
function PersonRow({ memberId }: { memberId: string }) {
  const { board } = usePlan();
  const member = board.members.find((m: { id: string }) => m.id === memberId)!;
  const rows: FlightRow[] = board.flights.rows.filter((row: FlightRow) => row.user_id === memberId);
  const arrive = rows.find((row) => row.direction === "arrive") ?? null;
  const depart = rows.find((row) => row.direction === "depart") ?? null;
  const mine = memberId === board.viewer.id;
  const fit = arrive ? arrivalFit(arrive, board.flights.target) : null;
  const line = (flight: FlightRow) =>
    flight.own ? `Getting ${flight.direction === "arrive" ? "there" : "home"} another way${flight.note ? `: ${flight.note}` : ""}` : `${flight.from} → ${flight.to} · ${when(flight)}${flight.flight_no ? ` · ${flight.flight_no}` : ""}`;
  return (
    <motion.li layout transition={SPRING} className="flex flex-col gap-2 rounded-xl border border-hairline bg-paper p-4">
      <div className="flex items-start gap-3">
        <Avatar id={member.id} name={member.display_name} src={member.avatar_url} size="sm" />
        <div className="flex min-w-0 flex-1 flex-col gap-1">
          <p className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <span className="font-medium break-words text-ink">{mine ? "You" : member.display_name}</span>
            {fit ? (
              <motion.span key={fit.text} initial={{ scale: 0.8, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={SPRING} className={cx("rounded-full px-2.5 py-0.5 text-xs font-medium", fit.tone === "good" ? "bg-success text-paper" : "bg-ember-soft text-ink")}>
                {fit.text}
              </motion.span>
            ) : null}
          </p>
          {arrive ? <p className={cx("text-sm break-words text-body", !arrive.own && "font-mono tabular-nums")}>{line(arrive)}</p> : <p className="text-sm text-secondary">No flight added yet.</p>}
          {arrive && !arrive.own && arrive.note ? <p className="text-sm break-words text-secondary">{arrive.note}</p> : null}
          {depart ? (
            <p className={cx("text-sm break-words text-secondary", !depart.own && "font-mono tabular-nums")}>
              <span className="font-sans">Home: </span>
              {line(depart)}
            </p>
          ) : null}
        </div>
      </div>
      {mine ? (
        <div className="-mb-2 -ml-2 flex flex-wrap">
          <MoneySheet title={arrive ? "Your flight there" : "Add your flight"} trigger={arrive ? "Change flight there" : "Add your flight"} triggerClassName={cx(TEXT_BUTTON, !arrive && "font-medium text-ink")}>
            <FlightForm direction="arrive" flight={arrive} />
          </MoneySheet>
          <MoneySheet title="Your flight home" trigger={depart ? "Change flight home" : "Add flight home"} triggerClassName={TEXT_BUTTON}>
            <FlightForm direction="depart" flight={depart} />
          </MoneySheet>
        </div>
      ) : null}
    </motion.li>
  );
}

/**
 * Flights: planners suggest where and when to land, each person adds their
 * own, and everyone sees who lands when. Jettison doesn't book: the search
 * link hands off to a site that does.
 */
export function Flights() {
  const { board } = usePlan();
  const target: FlightTarget | null = board.flights.target;
  const rows: FlightRow[] = board.flights.rows;
  const airports = board.airports ?? {};
  const arrivals = rows.filter((row) => row.direction === "arrive");
  const center = airports[target?.airport ?? arrivals.find((row) => row.to)?.to ?? ""] ?? null;
  const counts = new Map<string, number>();
  for (const row of arrivals) if (!row.own && row.from && airports[row.from] && row.from !== center?.code) counts.set(row.from, (counts.get(row.from) ?? 0) + 1);
  const origins = [...counts].map(([code, people]) => ({ airport: airports[code]!, people }));

  // Whoever lands first is first; people who haven't said come last, the viewer leading them.
  const arriveOf = (id: string) => arrivals.find((row) => row.user_id === id);
  const order = (id: string) => {
    const flight = arriveOf(id);
    return flight ? (flight.own ? "8" : `0${flight.date ?? "9999"}${flight.time ?? "99:99"}`) : id === board.viewer.id ? "90" : "91";
  };
  const people = [...board.members].sort((a: { id: string }, b: { id: string }) => order(a.id).localeCompare(order(b.id)));
  const window_ = target
    ? [
        target.arrive_date ? `on ${shortDay(target.arrive_date)}` : null,
        target.arrive_from && target.arrive_to
          ? `between ${formatMomentTime(target.arrive_from)} and ${formatMomentTime(target.arrive_to)}`
          : target.arrive_from
            ? `after ${formatMomentTime(target.arrive_from)}`
            : target.arrive_to
              ? `before ${formatMomentTime(target.arrive_to)}`
              : null,
      ]
        .filter(Boolean)
        .join(" ")
    : "";

  return (
    <section id="decision-flights" aria-labelledby="plan-flights" className="flex scroll-mt-20 flex-col gap-3">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="min-w-0">
          <h2 id="plan-flights" className="font-display text-xl text-ink">
            Flights
          </h2>
          <p className="text-sm text-secondary">Add your own flight so everyone knows who lands when. Booking happens on the airline&apos;s site.</p>
        </div>
        {board.viewer.can_lock ? (
          <MoneySheet
            title="Where and when to land"
            trigger={
              <>
                <PlusIcon className="h-4 w-4" /> {target ? "Change the suggestion" : "Suggest when to land"}
              </>
            }
            triggerClassName={ADD_BUTTON}
          >
            <TargetForm target={target} />
          </MoneySheet>
        ) : null}
      </div>

      <div className="paper-grain flex flex-col gap-3 rounded-xl border border-hairline bg-card p-4">
        <div className="flex items-start gap-3">
          <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-ember-soft text-ember-deep">
            <PlaneIcon />
          </span>
          {target ? (
            <p className="min-w-0 text-sm text-body">
              <span className="font-display text-lg leading-tight text-ink">
                Aim to land at {target.airport}
                {center && center.code === target.airport ? ` · ${center.city || center.name}` : ""}
              </span>
              <br />
              {window_ ? `${window_[0]!.toUpperCase()}${window_.slice(1)}. ` : ""}A suggestion, not a rule.
            </p>
          ) : (
            <p className="min-w-0 text-sm text-secondary">
              {board.viewer.can_lock ? "No suggestion yet. Say where and when to land, and people can aim for it." : "No suggested arrival yet. You can still add your flight."}
            </p>
          )}
        </div>
        {center && origins.length > 0 ? <Radar center={center} origins={origins} /> : null}
      </div>

      <ul className="grid gap-3 lg:grid-cols-2">
        {people.map((member: { id: string }) => (
          <PersonRow key={member.id} memberId={member.id} />
        ))}
      </ul>
    </section>
  );
}
