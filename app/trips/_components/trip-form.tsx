"use client";

import Link from "next/link";
import { useActionState, useId, useState, type ChangeEvent } from "react";

import { cx } from "@/lib/cx";
import { TripStamp } from "@/components/jettison/trip-cover";

import type { TripFormField, TripFormState } from "@/app/_actions/trips-actions";
import {
  TRIP_CURRENCIES,
  TRIP_DATE_MAX,
  TRIP_DATE_MIN,
  TRIP_DESCRIPTION_MAX,
  TRIP_DESTINATION_MAX,
  TRIP_NAME_MAX,
  TRIP_STAMP_MAX,
  TRIP_VIBES,
  TRIP_VIBES_MAX,
  TRIP_VISIBILITIES,
  type TripDetails,
} from "@/lib/trip-fields";

export type TripFormValues = {
  name: string;
  description: string;
  startDate: string;
  endDate: string;
  currency: string;
  destination: string;
  vibes: string[];
  stamp: string;
  visibility: TripDetails["visibility"];
};

const FIELD =
  "h-12 w-full px-3 rounded-md border border-hairline bg-paper text-ink focus-visible:outline-2 focus-visible:outline-ember";

/**
 * The form behind /trips/new and /trips/[id]/edit (Bead tripplanner-718).
 *
 * Fields are controlled, so React's reset after a form action can't wipe
 * what someone typed when the server refuses it. The action answers with
 * copy and the field it belongs to; the message is tied to that field with
 * aria-describedby and announced. The database decides what's valid; the
 * HTML limits only mirror it.
 *
 * The currency is picked once. In edit mode it's shown, not offered.
 * The submit bar sticks to the bottom of the screen while the form scrolls
 * (the anchored-bottom-action-bar motif).
 */
export function TripForm({
  action,
  initialValues,
  currencyEditable,
  submitLabel,
  pendingLabel,
  cancelHref,
}: {
  action: (state: TripFormState, formData: FormData) => Promise<TripFormState>;
  initialValues: TripFormValues;
  currencyEditable: boolean;
  submitLabel: string;
  pendingLabel: string;
  cancelHref: string;
}) {
  const [state, formAction, pending] = useActionState(action, { error: null });
  const [values, setValues] = useState(initialValues);
  const id = useId();

  const errorFor = (field: TripFormField) =>
    state.error?.field === field ? state.error.message : null;
  const nameError = errorFor("name");
  const datesError = errorFor("dates");
  const currencyError = errorFor("currency");
  const descriptionError = errorFor("description");
  const destinationError = errorFor("destination");
  const vibesError = errorFor("vibes");
  const stampError = errorFor("stamp");
  const formError = state.error && !state.error.field ? state.error.message : null;

  const update =
    (field: Exclude<keyof TripFormValues, "vibes" | "visibility">) =>
    (event: ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) =>
      setValues((current) => ({ ...current, [field]: event.target.value }));

  const toggleVibe = (vibe: string, on: boolean) =>
    setValues((current) => ({
      ...current,
      vibes: on ? [...current.vibes, vibe] : current.vibes.filter((v) => v !== vibe),
    }));

  const currency = TRIP_CURRENCIES.find((c) => c.code === values.currency);

  return (
    <form action={formAction} noValidate className="flex flex-col gap-6">
      <div className="flex flex-col gap-1">
        <label htmlFor={`${id}-name`} className="text-sm text-secondary">
          Trip name
        </label>
        <input
          id={`${id}-name`}
          name="name"
          type="text"
          autoComplete="off"
          enterKeyHint="next"
          required
          maxLength={TRIP_NAME_MAX}
          value={values.name}
          onChange={update("name")}
          disabled={pending}
          aria-invalid={nameError ? true : undefined}
          aria-describedby={nameError ? `${id}-name-error` : undefined}
          className="h-12 px-3 rounded-md border border-hairline bg-paper text-ink font-display text-lg focus-visible:outline-2 focus-visible:outline-ember"
        />
        {nameError ? (
          <span id={`${id}-name-error`} role="alert" className="text-sm text-error">
            {nameError}
          </span>
        ) : null}
      </div>

      <div className="flex flex-col gap-1">
        <label htmlFor={`${id}-destination`} className="text-sm text-secondary">
          Destination <span className="text-xs">(optional)</span>
        </label>
        <input
          id={`${id}-destination`}
          name="destination"
          type="text"
          autoComplete="off"
          enterKeyHint="next"
          maxLength={TRIP_DESTINATION_MAX}
          value={values.destination}
          onChange={update("destination")}
          placeholder="Lisbon, Portugal"
          disabled={pending}
          aria-invalid={destinationError ? true : undefined}
          aria-describedby={destinationError ? `${id}-destination-error` : undefined}
          className={FIELD}
        />
        {destinationError ? (
          <span id={`${id}-destination-error`} role="alert" className="text-sm text-error">
            {destinationError}
          </span>
        ) : null}
      </div>

      <fieldset
        className="flex flex-col gap-2 m-0 p-0 border-0 min-w-0"
        aria-describedby={datesError ? `${id}-dates-error` : `${id}-dates-hint`}
      >
        <legend className="text-sm text-secondary mb-1">Dates</legend>
        <div className="grid grid-cols-2 gap-3">
          <label className="flex flex-col gap-1 min-w-0" htmlFor={`${id}-start`}>
            <span className="text-xs text-secondary">Starts</span>
            <input
              id={`${id}-start`}
              name="start_date"
              type="date"
              min={TRIP_DATE_MIN}
              max={values.endDate || TRIP_DATE_MAX}
              value={values.startDate}
              onChange={update("startDate")}
              disabled={pending}
              aria-invalid={datesError ? true : undefined}
              className="h-12 w-full min-w-0 px-3 rounded-md border border-hairline bg-paper text-ink focus-visible:outline-2 focus-visible:outline-ember"
            />
          </label>
          <label className="flex flex-col gap-1 min-w-0" htmlFor={`${id}-end`}>
            <span className="text-xs text-secondary">Ends</span>
            <input
              id={`${id}-end`}
              name="end_date"
              type="date"
              min={values.startDate || TRIP_DATE_MIN}
              max={TRIP_DATE_MAX}
              value={values.endDate}
              onChange={update("endDate")}
              disabled={pending}
              aria-invalid={datesError ? true : undefined}
              className="h-12 w-full min-w-0 px-3 rounded-md border border-hairline bg-paper text-ink focus-visible:outline-2 focus-visible:outline-ember"
            />
          </label>
        </div>
        {datesError ? (
          <span id={`${id}-dates-error`} role="alert" className="text-sm text-error">
            {datesError}
          </span>
        ) : (
          <span id={`${id}-dates-hint`} className="text-xs text-secondary">
            Optional. Leave them blank until you&apos;ve decided.
          </span>
        )}
      </fieldset>

      {currencyEditable ? (
        <div className="flex flex-col gap-1">
          <label htmlFor={`${id}-currency`} className="text-sm text-secondary">
            Currency
          </label>
          <select
            id={`${id}-currency`}
            name="currency"
            value={values.currency}
            onChange={update("currency")}
            disabled={pending}
            aria-invalid={currencyError ? true : undefined}
            aria-describedby={currencyError ? `${id}-currency-error` : `${id}-currency-hint`}
            className="h-12 px-3 rounded-md border border-hairline bg-paper text-ink focus-visible:outline-2 focus-visible:outline-ember"
          >
            {TRIP_CURRENCIES.map((c) => (
              <option key={c.code} value={c.code}>
                {c.code} · {c.name}
              </option>
            ))}
          </select>
          {currencyError ? (
            <span id={`${id}-currency-error`} role="alert" className="text-sm text-error">
              {currencyError}
            </span>
          ) : (
            <span id={`${id}-currency-hint`} className="text-xs text-secondary">
              Every expense in the trip is kept in this currency. It can&apos;t change later.
            </span>
          )}
        </div>
      ) : (
        <div className="flex flex-col gap-1">
          <p className="text-sm text-secondary">Currency</p>
          <p className="text-ink">
            <span className="font-mono">{values.currency}</span>
            {currency ? <> · {currency.name}</> : null}
          </p>
          <p className="text-xs text-secondary">Set when the trip was created.</p>
        </div>
      )}

      <div className="flex flex-col gap-1">
        <label htmlFor={`${id}-description`} className="text-sm text-secondary">
          Description <span className="text-xs">(optional)</span>
        </label>
        <textarea
          id={`${id}-description`}
          name="description"
          rows={4}
          maxLength={TRIP_DESCRIPTION_MAX}
          value={values.description}
          onChange={update("description")}
          disabled={pending}
          aria-invalid={descriptionError ? true : undefined}
          aria-describedby={descriptionError ? `${id}-description-error` : undefined}
          className="px-3 py-2 rounded-md border border-hairline bg-paper text-ink leading-relaxed focus-visible:outline-2 focus-visible:outline-ember"
        />
        {descriptionError ? (
          <span id={`${id}-description-error`} role="alert" className="text-sm text-error">
            {descriptionError}
          </span>
        ) : null}
      </div>

      <fieldset
        className="m-0 flex min-w-0 flex-col border-0 p-0"
        aria-describedby={vibesError ? `${id}-vibes-error` : undefined}
      >
        <legend className="mb-2 text-sm text-secondary">
          Vibes <span className="text-xs">(up to {TRIP_VIBES_MAX})</span>
        </legend>
        <div className="flex flex-wrap gap-2">
          {TRIP_VIBES.map((vibe) => {
            const on = values.vibes.includes(vibe);
            return (
              <label
                key={vibe}
                className={cx(
                  "inline-flex min-h-11 cursor-pointer items-center rounded-full border px-4 text-sm has-focus-visible:outline-2 has-focus-visible:outline-ember has-disabled:cursor-not-allowed has-disabled:opacity-50",
                  on ? "border-ember bg-ember-soft text-ink" : "border-hairline bg-paper text-secondary",
                )}
              >
                <input
                  type="checkbox"
                  name="vibe"
                  value={vibe}
                  checked={on}
                  disabled={!on && values.vibes.length >= TRIP_VIBES_MAX}
                  onChange={(event) => toggleVibe(vibe, event.target.checked)}
                  className="sr-only"
                />
                {vibe}
              </label>
            );
          })}
        </div>
        {vibesError ? (
          <span id={`${id}-vibes-error`} role="alert" className="mt-1 text-sm text-error">
            {vibesError}
          </span>
        ) : null}
      </fieldset>

      <div className="flex flex-col gap-1">
        <label htmlFor={`${id}-stamp`} className="text-sm text-secondary">
          Stamp <span className="text-xs">(optional)</span>
        </label>
        <div className="flex items-center gap-3">
          <input
            id={`${id}-stamp`}
            name="stamp"
            type="text"
            autoComplete="off"
            maxLength={TRIP_STAMP_MAX}
            value={values.stamp}
            onChange={update("stamp")}
            disabled={pending}
            aria-invalid={stampError ? true : undefined}
            aria-describedby={stampError ? `${id}-stamp-error` : `${id}-stamp-hint`}
            className={`min-w-0 flex-1 ${FIELD}`}
          />
          <span className="rounded bg-card p-2">
            <TripStamp
              trip={{
                name: values.name,
                destination: values.destination.trim() || null,
                stamp: values.stamp.trim() || null,
              }}
              className="-rotate-3"
            />
          </span>
        </div>
        {stampError ? (
          <span id={`${id}-stamp-error`} role="alert" className="text-sm text-error">
            {stampError}
          </span>
        ) : (
          <span id={`${id}-stamp-hint`} className="text-xs text-secondary">
            What the postage stamp says. Left blank, it uses the destination.
          </span>
        )}
      </div>

      <fieldset className="m-0 flex min-w-0 flex-col gap-2 border-0 p-0">
        <legend className="mb-2 text-sm text-secondary">Who can see this trip</legend>
        {TRIP_VISIBILITIES.map(({ value, label, hint }) => (
          <label
            key={value}
            className="flex min-h-14 cursor-pointer items-center gap-3 rounded-md border border-hairline bg-paper px-3 py-2 has-checked:border-ember has-checked:bg-ember-soft has-focus-visible:outline-2 has-focus-visible:outline-ember"
          >
            <input
              type="radio"
              name="visibility"
              value={value}
              checked={values.visibility === value}
              onChange={() => setValues((current) => ({ ...current, visibility: value }))}
              className="size-4 shrink-0 accent-ember"
            />
            <span>
              <span className="block text-sm font-medium text-ink">{label}</span>
              <span className="block text-xs text-secondary">{hint}</span>
            </span>
          </label>
        ))}
        <p className="text-xs text-secondary">
          Whatever you pick, only the people going see who&apos;s going, the itinerary and the money.
        </p>
      </fieldset>

      <div className="sticky bottom-(--tab-bar) lg:bottom-0 -mx-5 sm:-mx-7 flex flex-col gap-3 border-t border-hairline bg-paper/95 px-5 sm:px-7 py-3 backdrop-blur-sm">
        {formError ? (
          <p role="alert" className="text-sm text-error">
            {formError}
          </p>
        ) : null}
        <div className="flex gap-3">
          <Link
            href={cancelHref}
            className="h-12 px-5 rounded-md border border-hairline bg-card text-ink font-medium flex items-center justify-center hover:bg-paper"
          >
            Cancel
          </Link>
          <button
            type="submit"
            disabled={pending}
            className="flex-1 h-12 rounded-md bg-ember-deep text-paper font-medium hover:bg-ember-deep/90 disabled:opacity-60"
          >
            {pending ? pendingLabel : submitLabel}
          </button>
        </div>
      </div>
    </form>
  );
}
