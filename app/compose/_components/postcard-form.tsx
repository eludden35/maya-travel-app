"use client";

import { useActionState, useEffect, useId, useRef, useState } from "react";

import type { PostcardFormState } from "@/app/_actions/posts-actions";
import { CloseIcon, GlobeIcon, LockIcon, PeopleIcon, PhotoIcon, SendIcon } from "@/components/jettison/icons";
import { PHOTO_TYPES, sendPhoto } from "@/components/jettison/photo-upload";
import { ALT_MAX, CAPTION_MAX, PHOTOS_MAX } from "@/lib/post-fields";

type Photo = {
  key: number;
  preview: string;
  alt: string;
  /** Set once it's uploaded. */
  imageId?: string;
  error?: string;
};

const AUDIENCES = [
  { value: "trip", label: "Trip members", hint: "Only people on this trip.", icon: LockIcon },
  { value: "followers", label: "Followers", hint: "Your trip, plus people who follow you.", icon: PeopleIcon },
  { value: "public", label: "Public", hint: "Anyone on Jettison.", icon: GlobeIcon },
] as const;

/**
 * Photos upload as they're picked, so sending is quick and a photo that
 * fails says so on its own. Nothing is posted until "Mail it".
 */
export function PostcardForm({
  action,
  tripIsPublic,
  moments,
}: {
  action: (state: PostcardFormState, formData: FormData) => Promise<PostcardFormState>;
  tripIsPublic: boolean;
  moments: { id: string; title: string }[];
}) {
  const [state, formAction, pending] = useActionState(action, { error: null });
  const [photos, setPhotos] = useState<Photo[]>([]);
  const [caption, setCaption] = useState("");
  const [audience, setAudience] = useState("trip");
  const [momentId, setMomentId] = useState("");
  const input = useRef<HTMLInputElement>(null);
  const nextKey = useRef(0);
  const previews = useRef<string[]>([]);
  const id = useId();

  useEffect(() => () => previews.current.forEach((url) => URL.revokeObjectURL(url)), []);

  const change = (key: number, patch: Partial<Photo>) =>
    setPhotos((all) => all.map((photo) => (photo.key === key ? { ...photo, ...patch } : photo)));

  const add = async (files: File[]) => {
    const added = files.slice(0, PHOTOS_MAX - photos.length).map((file) => {
      const preview = URL.createObjectURL(file);
      previews.current.push(preview);
      return { file, photo: { key: nextKey.current++, preview, alt: "" } };
    });
    setPhotos((all) => [...all, ...added.map(({ photo }) => photo)]);
    // One at a time: a phone on hotel wifi does better with that.
    for (const { file, photo } of added) {
      const sent = await sendPhoto(file, "post");
      change(photo.key, "error" in sent ? { error: sent.error } : { imageId: sent.imageId });
    }
  };

  const uploading = photos.some((photo) => !photo.imageId && !photo.error);
  const broken = photos.some((photo) => photo.error);

  return (
    <form action={formAction} className="flex flex-col gap-6">
      <input
        type="hidden"
        name="photos"
        value={JSON.stringify(
          photos.flatMap(({ imageId, alt }) => (imageId ? [{ imageId, alt }] : [])),
        )}
      />

      <section aria-labelledby={`${id}-photos`} className="flex flex-col gap-3">
        <h2 id={`${id}-photos`} className="text-sm font-medium text-ink">
          Photos <span className="font-normal text-secondary">(up to {PHOTOS_MAX})</span>
        </h2>
        <ul className="flex flex-col gap-3">
          {photos.map((photo, index) => (
            <li key={photo.key} className="flex gap-3 rounded-xl border border-hairline bg-paper p-3">
              <span className="relative h-24 w-24 shrink-0 overflow-hidden rounded-md bg-card sm:h-28 sm:w-28">
                {/* eslint-disable-next-line @next/next/no-img-element -- a local preview */}
                <img src={photo.preview} alt="" className="h-full w-full object-cover" />
                {!photo.imageId && !photo.error ? (
                  <span role="status" className="absolute inset-0 flex items-center justify-center bg-paper/80 text-xs text-ink">
                    Uploading…
                  </span>
                ) : null}
              </span>
              <div className="flex min-w-0 flex-1 flex-col gap-1">
                <div className="flex items-start justify-between gap-2">
                  <label htmlFor={`${id}-alt-${photo.key}`} className="pt-1 text-sm text-ink">
                    Describe photo {index + 1}
                    <span className="block text-xs text-secondary">For people who can&apos;t see it.</span>
                  </label>
                  <button
                    type="button"
                    aria-label={`Remove photo ${index + 1}`}
                    onClick={() => setPhotos((all) => all.filter(({ key }) => key !== photo.key))}
                    className="-mt-1 -mr-1 inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-secondary hover:bg-card hover:text-ink"
                  >
                    <CloseIcon className="h-4 w-4" />
                  </button>
                </div>
                {photo.error ? (
                  <p role="alert" className="text-sm text-error">
                    {photo.error}
                  </p>
                ) : (
                  <input
                    id={`${id}-alt-${photo.key}`}
                    type="text"
                    maxLength={ALT_MAX}
                    value={photo.alt}
                    onChange={(event) => change(photo.key, { alt: event.target.value })}
                    className="h-11 w-full rounded-md border border-hairline bg-paper px-3 text-ink focus-visible:outline-2 focus-visible:outline-ember"
                  />
                )}
              </div>
            </li>
          ))}
        </ul>
        {photos.length < PHOTOS_MAX ? (
          <>
            <input
              ref={input}
              type="file"
              multiple
              accept={PHOTO_TYPES}
              aria-label="Photos"
              tabIndex={-1}
              className="sr-only"
              onChange={(event) => {
                const files = [...(event.target.files ?? [])];
                event.target.value = "";
                void add(files);
              }}
            />
            <button
              type="button"
              onClick={() => input.current?.click()}
              className={
                photos.length === 0
                  ? "flex min-h-44 flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-stamp bg-paper text-ink hover:border-ember"
                  : "inline-flex min-h-11 items-center gap-2 self-start rounded-md border border-hairline bg-paper px-4 text-sm font-medium text-ink hover:bg-card"
              }
            >
              <PhotoIcon className={photos.length === 0 ? "h-8 w-8 text-ember" : "h-4 w-4"} />
              {photos.length === 0 ? "Add photos" : "Add more"}
            </button>
          </>
        ) : null}
      </section>

      <div className="flex flex-col gap-1.5">
        <label htmlFor={`${id}-caption`} className="text-sm font-medium text-ink">
          Caption
        </label>
        <textarea
          id={`${id}-caption`}
          name="body"
          rows={3}
          maxLength={CAPTION_MAX}
          value={caption}
          onChange={(event) => setCaption(event.target.value)}
          placeholder="Say something about this moment…"
          aria-describedby={`${id}-count`}
          className="rounded-md border border-hairline bg-paper p-3 font-display text-lg leading-relaxed text-ink placeholder:text-secondary/80 focus-visible:outline-2 focus-visible:outline-ember"
        />
        <span id={`${id}-count`} className="text-xs text-secondary tabular-nums">
          {caption.length} / {CAPTION_MAX}
          <span className="sr-only"> characters</span>
        </span>
      </div>

      {moments.length > 0 ? (
        <div className="flex flex-col gap-1.5">
          <label htmlFor={`${id}-moment`} className="text-sm font-medium text-ink">
            Tag it to a moment <span className="font-normal text-secondary">(optional)</span>
          </label>
          <select
            id={`${id}-moment`}
            name="moment_id"
            value={momentId}
            onChange={(event) => setMomentId(event.target.value)}
            className="h-12 rounded-md border border-hairline bg-paper px-3 text-ink focus-visible:outline-2 focus-visible:outline-ember"
          >
            <option value="">None</option>
            {moments.map((moment) => (
              <option key={moment.id} value={moment.id}>
                {moment.title}
              </option>
            ))}
          </select>
        </div>
      ) : null}

      <fieldset className="m-0 flex min-w-0 flex-col gap-2 border-0 p-0">
        <legend className="mb-2 text-sm font-medium text-ink">Who can see it</legend>
        {AUDIENCES.map(({ value, label, hint, icon: Icon }) => {
          const off = value === "public" && !tripIsPublic;
          return (
            <label
              key={value}
              className="flex min-h-14 cursor-pointer items-center gap-3 rounded-md border border-hairline bg-paper px-3 py-2 has-checked:border-ember has-checked:bg-ember-soft has-focus-visible:outline-2 has-focus-visible:outline-ember has-disabled:cursor-not-allowed has-disabled:bg-card/50"
            >
              <input
                type="radio"
                name="audience"
                value={value}
                disabled={off}
                checked={audience === value}
                onChange={() => setAudience(value)}
                className="size-4 shrink-0 accent-ember"
              />
              <Icon className="h-5 w-5 shrink-0 text-secondary" />
              <span>
                <span className="block text-sm font-medium text-ink">{label}</span>
                <span className="block text-xs text-secondary">
                  {off ? "Only on public trips. This one isn't." : hint}
                </span>
              </span>
            </label>
          );
        })}
        {audience === "followers" && !tripIsPublic ? (
          <p className="text-xs text-secondary">
            Followers who aren&apos;t on the trip won&apos;t see its name.
          </p>
        ) : null}
      </fieldset>

      <div className="sticky bottom-(--tab-bar) z-10 -mx-4 flex flex-col gap-2 border-t border-hairline bg-paper/95 px-4 py-3 backdrop-blur-sm lg:bottom-0">
        {state.error ? (
          <p role="alert" className="text-sm text-error">
            {state.error}
          </p>
        ) : null}
        <button
          type="submit"
          disabled={pending || uploading || broken || photos.length === 0 || caption.trim() === ""}
          className="inline-flex h-12 items-center justify-center gap-2 rounded-md bg-ember-deep font-medium text-paper hover:bg-ember-deep/90 disabled:opacity-60"
        >
          <SendIcon className="h-4 w-4" />
          {pending ? "Sending…" : uploading ? "Uploading photos…" : "Mail it"}
        </button>
        {broken ? (
          <p className="text-center text-sm text-secondary">Remove the photo that didn&apos;t upload to send the rest.</p>
        ) : null}
      </div>
    </form>
  );
}
