"use client";

import { useActionState, useId, useState } from "react";

import type { CommentFormState } from "@/app/_actions/comments-actions";
import { COMMENT_MAX } from "@/lib/post-fields";

/** The box remounts empty after each comment sent, and keeps a refused one. */
export function CommentForm({
  action,
}: {
  action: (state: CommentFormState, formData: FormData) => Promise<CommentFormState>;
}) {
  const [state, formAction, pending] = useActionState(action, { error: null, sent: 0 });
  return (
    <form action={formAction} className="flex flex-col gap-2 border-t border-hairline pt-4">
      <Box key={state.sent} error={state.error} pending={pending} />
      <p className="sr-only" aria-live="polite">
        {state.sent > 0 && !state.error ? `Comment sent.${state.sent % 2 === 0 ? "\u00a0" : ""}` : ""}
      </p>
    </form>
  );
}

function Box({ error, pending }: { error: string | null; pending: boolean }) {
  const [body, setBody] = useState("");
  const id = useId();
  return (
    <>
      <label htmlFor={id} className="text-sm font-medium text-ink">
        Add a comment
      </label>
      <textarea
        id={id}
        name="body"
        rows={2}
        maxLength={COMMENT_MAX}
        value={body}
        onChange={(event) => setBody(event.target.value)}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? `${id}-error` : undefined}
        className="rounded-md border border-hairline bg-paper p-3 leading-relaxed text-ink focus-visible:outline-2 focus-visible:outline-ember"
      />
      {error ? (
        <p id={`${id}-error`} role="alert" className="text-sm text-error">
          {error}
        </p>
      ) : null}
      <button
        type="submit"
        disabled={pending || body.trim() === ""}
        className="h-11 self-end rounded-md bg-ember-deep px-5 text-sm font-medium text-paper hover:bg-ember-deep/90 disabled:opacity-60"
      >
        {pending ? "Sending…" : "Send"}
      </button>
    </>
  );
}
