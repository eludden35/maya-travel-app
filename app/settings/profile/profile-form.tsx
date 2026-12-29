"use client";

import { useActionState, useId, useState } from "react";

import { updateProfileAction } from "@/app/_actions/profile-actions";

const FIELD =
  "rounded-lg border border-hairline bg-paper px-3.5 text-ink focus-visible:outline-2 focus-visible:outline-ember";

/** Fields are controlled, so a refused save keeps what was typed. */
export function ProfileForm({
  handle,
  displayName,
  bio,
  isDiscoverable,
}: {
  handle: string;
  displayName: string;
  bio: string;
  isDiscoverable: boolean;
}) {
  const [state, formAction, pending] = useActionState(updateProfileAction, { error: null });
  const [name, setName] = useState(displayName);
  const [about, setAbout] = useState(bio);
  const [discoverable, setDiscoverable] = useState(isDiscoverable);
  const id = useId();
  const errorFor = (field: "display_name" | "bio" | null) =>
    state.error?.field === field ? state.error.message : null;
  const nameError = errorFor("display_name");
  const bioError = errorFor("bio");
  const formError = errorFor(null);

  return (
    <form action={formAction} noValidate className="flex flex-col gap-6">
      <div className="flex flex-col gap-1">
        <p className="text-sm font-medium text-ink">Handle</p>
        <p className="text-secondary">@{handle}</p>
        <p className="text-xs text-secondary">Handles don&apos;t change.</p>
      </div>
      <div className="flex flex-col gap-1.5">
        <label htmlFor={`${id}-name`} className="text-sm font-medium text-ink">
          Display name
        </label>
        <input
          id={`${id}-name`}
          name="display_name"
          type="text"
          autoComplete="name"
          maxLength={50}
          value={name}
          onChange={(event) => setName(event.target.value)}
          aria-invalid={nameError ? true : undefined}
          aria-describedby={nameError ? `${id}-name-error` : undefined}
          className={`h-12 ${FIELD}`}
        />
        {nameError ? (
          <span id={`${id}-name-error`} role="alert" className="text-sm text-error">
            {nameError}
          </span>
        ) : null}
      </div>
      <div className="flex flex-col gap-1.5">
        <label htmlFor={`${id}-bio`} className="text-sm font-medium text-ink">
          Bio <span className="font-normal text-secondary">(optional)</span>
        </label>
        <textarea
          id={`${id}-bio`}
          name="bio"
          rows={4}
          maxLength={500}
          value={about}
          onChange={(event) => setAbout(event.target.value)}
          aria-invalid={bioError ? true : undefined}
          aria-describedby={bioError ? `${id}-bio-error` : undefined}
          className={`py-3 leading-relaxed ${FIELD}`}
        />
        {bioError ? (
          <span id={`${id}-bio-error`} role="alert" className="text-sm text-error">
            {bioError}
          </span>
        ) : null}
      </div>
      <label className="flex min-h-11 items-start gap-3">
        <input
          type="checkbox"
          name="is_discoverable"
          checked={discoverable}
          onChange={(event) => setDiscoverable(event.target.checked)}
          className="mt-0.5 size-5 shrink-0 accent-ember"
        />
        <span className="text-sm">
          <span className="block font-medium text-ink">Suggest me to other people</span>
          <span className="block text-secondary">
            Shows you under &ldquo;People to follow&rdquo;. Anyone with your handle can still find
            you.
          </span>
        </span>
      </label>
      {formError ? (
        <p role="alert" className="text-sm text-error">
          {formError}
        </p>
      ) : null}
      <button
        type="submit"
        disabled={pending}
        className="h-12 rounded-md bg-ember-deep font-medium text-paper hover:bg-ember-deep/90 disabled:opacity-60"
      >
        {pending ? "Saving…" : "Save profile"}
      </button>
    </form>
  );
}
