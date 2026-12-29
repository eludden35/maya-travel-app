"use client";

import { useEffect, useId, useState } from "react";

import { PlaceMap } from "@/components/jettison/place-map";
import { PinIcon } from "@/components/jettison/icons";
import { cx } from "@/lib/cx";
import {
  PLACE_KEPT,
  PLACE_UNMATCHED,
  placeSearchNote,
  type FoundPlace,
  type MapPlace,
  type PlaceSearch,
} from "@/lib/place-types";
import { TRIP_DESTINATION_MAX } from "@/lib/trip-fields";

/** The trip's destination as the form holds it. `id` is unset for one saved earlier. */
export type Destination = { label: string; place: MapPlace | null; id?: string };

const TYPING_PAUSE_MS = 300;

/**
 * Where the trip is going: type, then pick a real place from the list. What
 * the form sends is the picked place's id, never the typed words. Empty is
 * "not decided yet"; an older trip's typed destination stays until its
 * organizer picks (ADR 0009).
 */
export function PlacePicker({
  initial,
  value,
  onChange,
  needed,
  disabled,
  error: refusal,
}: {
  initial: Destination | null;
  value: Destination | null;
  onChange: (next: Destination | null) => void;
  /** The trip is public, so it needs a place. */
  needed: boolean;
  disabled: boolean;
  error: string | null;
}) {
  const id = useId();
  const [text, setText] = useState(value?.label ?? "");
  const [found, setFound] = useState<{ query: string; places: FoundPlace[]; note: string | null } | null>(null);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);

  const typed = text.trim();
  const picked = value !== null && value.label === typed;
  // An older trip's typed destination is looked up as soon as they come to it.
  const olderText = picked && value.place === null;
  const settled = picked && !(olderText && open);
  const searching = !settled && typed.length >= 2 && found?.query !== typed;
  const places = !settled && found?.query === typed ? found.places : [];
  const listed = open && places.length > 0;

  useEffect(() => {
    if (settled || typed.length < 2) return;
    const stop = new AbortController();
    const timer = setTimeout(async () => {
      let answer: PlaceSearch = { status: "unavailable", places: [] };
      try {
        const response = await fetch(`/api/places?q=${encodeURIComponent(typed)}`, { signal: stop.signal });
        if (response.ok) answer = (await response.json()) as PlaceSearch;
      } catch {
        // Offline reads the same as the search being down.
      }
      if (stop.signal.aborted) return;
      setFound({
        query: typed,
        places: answer.places,
        note: placeSearchNote(answer.status, answer.places.length, typed),
      });
      setActive(0);
    }, TYPING_PAUSE_MS);
    return () => {
      clearTimeout(timer);
      stop.abort();
    };
  }, [typed, settled]);

  const pick = (place: FoundPlace) => {
    onChange({ id: place.id, label: place.label, place });
    setText(place.label);
    setOpen(false);
  };

  // Picking a place answers whatever the server said about the last one.
  const error = picked && value.place ? null : refusal;
  const sent = picked ? (value.id ?? PLACE_KEPT) : typed === "" ? "" : PLACE_UNMATCHED;
  const note = searching
    ? "Searching…"
    : listed
      ? `${places.length === 1 ? "1 place" : `${places.length} places`} to pick from. Not there? Add its state or country, or “national park”.`
      : !settled && found?.query === typed && found.note
        ? found.note
        : olderText
          ? "This isn't on the map yet. Tap it to pick the real place from the list."
          : !picked && typed !== ""
            ? "Pick a place from the list, or clear this to decide later."
            : picked
              ? ""
              : needed
                ? "Public trips need a place, so people can find them on the map."
                : "Leave it empty if you haven't decided yet.";

  return (
    <div className="flex flex-col gap-1">
      <label htmlFor={id} className="text-sm text-secondary">
        Destination <span className="text-xs">{needed ? "(needed for a public trip)" : "(optional)"}</span>
      </label>
      <input type="hidden" name="place" value={sent} />
      <div className="relative">
        <input
          id={id}
          type="text"
          role="combobox"
          aria-expanded={listed}
          aria-controls={`${id}-list`}
          aria-autocomplete="list"
          aria-activedescendant={listed ? `${id}-${active}` : undefined}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? `${id}-error ${id}-note` : `${id}-note`}
          autoComplete="off"
          enterKeyHint="search"
          maxLength={TRIP_DESTINATION_MAX}
          placeholder="Search for a city, country or park"
          disabled={disabled}
          value={text}
          onChange={(event) => {
            const next = event.target.value;
            setText(next);
            setOpen(true);
            // Typing the saved destination back means it hasn't changed.
            onChange(initial !== null && next.trim() === initial.label ? initial : null);
          }}
          onFocus={() => setOpen(true)}
          onKeyDown={(event) => {
            if (event.key === "Enter" && !settled && typed !== "") {
              // Never sends the form half-typed.
              event.preventDefault();
              if (listed) pick(places[active]!);
            } else if ((event.key === "ArrowDown" || event.key === "ArrowUp") && places.length > 0) {
              event.preventDefault();
              if (!open) setOpen(true);
              else setActive((i) => (i + (event.key === "ArrowDown" ? 1 : places.length - 1)) % places.length);
            } else if (event.key === "Escape" && listed) {
              event.stopPropagation();
              setOpen(false);
            }
          }}
          onBlur={() => setOpen(false)}
          className="h-12 w-full rounded-md border border-hairline bg-paper px-3 text-ink placeholder:text-secondary/70 focus-visible:outline-2 focus-visible:outline-ember"
        />
        <ul
          id={`${id}-list`}
          role="listbox"
          aria-label="Matching places"
          className={cx(
            "absolute top-full right-0 left-0 z-20 mt-1 max-h-72 overflow-y-auto rounded-md border border-hairline bg-paper shadow-lg",
            !listed && "hidden",
          )}
        >
          {places.map((place, i) => {
            const [name, ...within] = place.label.split(", ");
            return (
              // Focus stays in the field; the arrow keys move through these.
              <li
                key={place.id}
                id={`${id}-${i}`}
                role="option"
                aria-selected={i === active}
                onMouseDown={(event) => event.preventDefault()}
                onClick={() => pick(place)}
                className={cx(
                  "flex min-h-12 w-full cursor-pointer items-center gap-2 px-3 py-1.5 text-left hover:bg-card",
                  i === active && "bg-card",
                )}
              >
                <PinIcon className="h-4 w-4 shrink-0 text-ember" />
                <span className="min-w-0 text-sm break-words text-ink">
                  <span className="font-medium">{name}</span>
                  {within.length > 0 ? <span className="text-secondary">, {within.join(", ")}</span> : null}
                </span>
              </li>
            );
          })}
        </ul>
      </div>
      {error ? (
        <span id={`${id}-error`} role="alert" className="text-sm text-error">
          {error}
        </span>
      ) : null}
      <span id={`${id}-note`} aria-live="polite" className="text-xs text-secondary empty:hidden">
        {note}
      </span>
      {picked && value.place ? (
        <PlaceMap key={value.label} place={value.place} label={value.label} still className="mt-1 h-44" />
      ) : (
        <span className="text-xs text-secondary">
          Places from{" "}
          <a href="https://www.geoapify.com/" target="_blank" rel="noreferrer" className="underline underline-offset-2">
            Geoapify
          </a>{" "}
          and{" "}
          <a
            href="https://www.openstreetmap.org/copyright"
            target="_blank"
            rel="noreferrer"
            className="underline underline-offset-2"
          >
            OpenStreetMap
          </a>
          .
        </span>
      )}
    </div>
  );
}
