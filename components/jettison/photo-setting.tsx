"use client";

import { useId, useRef, useState, useTransition, type ReactNode } from "react";

import { PHOTO_TYPES, sendPhoto } from "@/components/jettison/photo-upload";

const BUTTON =
  "inline-flex min-h-11 items-center rounded-md border border-hairline bg-paper px-4 text-sm font-medium text-ink hover:bg-card disabled:opacity-60";

/**
 * One photo that saves as soon as it's picked: a profile photo or a trip's
 * cover. `action` attaches the uploaded photo, or removes it with `null`.
 */
export function PhotoSetting({
  label,
  use,
  hasPhoto,
  action,
  children,
}: {
  label: string;
  use: "avatar" | "cover";
  hasPhoto: boolean;
  action: (imageId: string | null) => Promise<string | null>;
  /** The photo as it is now. */
  children: ReactNode;
}) {
  const input = useRef<HTMLInputElement>(null);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState("");
  const [pending, start] = useTransition();
  const id = useId();

  const save = (file: File | null) =>
    start(async () => {
      setError(null);
      setSaved("");
      let imageId: string | null = null;
      if (file) {
        const sent = await sendPhoto(file, use);
        if ("error" in sent) return setError(sent.error);
        imageId = sent.imageId;
      }
      const problem = await action(imageId);
      setError(problem);
      if (problem === null) setSaved(file ? "Photo saved." : "Photo removed.");
    });

  return (
    <div role="group" aria-labelledby={`${id}-label`} className="flex flex-col gap-3">
      <p id={`${id}-label`} className="text-sm font-medium text-ink">
        {label}
      </p>
      {children}
      <div className="flex flex-wrap items-center gap-3">
        <input
          ref={input}
          type="file"
          accept={PHOTO_TYPES}
          aria-label={label}
          tabIndex={-1}
          className="sr-only"
          onChange={(event) => {
            const file = event.target.files?.[0];
            event.target.value = "";
            if (file) save(file);
          }}
        />
        <button type="button" disabled={pending} onClick={() => input.current?.click()} className={BUTTON}>
          {pending ? "Saving…" : hasPhoto ? "Change photo" : "Add a photo"}
        </button>
        {hasPhoto && !pending ? (
          <button
            type="button"
            onClick={() => save(null)}
            className="inline-flex min-h-11 items-center px-2 text-sm text-secondary hover:text-error"
          >
            Remove
          </button>
        ) : null}
      </div>
      {error ? (
        <p role="alert" className="text-sm text-error">
          {error}
        </p>
      ) : null}
      <p aria-live="polite" className="sr-only">
        {saved}
      </p>
    </div>
  );
}
