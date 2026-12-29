"use client";

import { useActionState, useId, useState } from "react";

import { deleteAccountAction } from "@/app/_actions/account-actions";

/** Typing the handle is the confirmation. */
export function DeleteAccountForm({ handle }: { handle: string }) {
  const [state, action, pending] = useActionState(deleteAccountAction, { error: null });
  const [typed, setTyped] = useState("");
  const id = useId();
  const matches = typed.trim().replace(/^@/, "").toLowerCase() === handle;
  return (
    <form action={action} className="flex flex-col gap-3">
      <label htmlFor={id} className="text-sm text-ink">
        Type <strong className="font-medium">{handle}</strong> to confirm
      </label>
      <input
        id={id}
        name="confirm"
        type="text"
        autoComplete="off"
        autoCapitalize="none"
        spellCheck={false}
        value={typed}
        onChange={(event) => setTyped(event.target.value)}
        aria-invalid={state.error ? true : undefined}
        aria-describedby={state.error ? `${id}-error` : undefined}
        className="h-12 rounded-md border border-hairline bg-paper px-3 text-ink focus-visible:outline-2 focus-visible:outline-ember"
      />
      {state.error ? (
        <p id={`${id}-error`} role="alert" className="text-sm text-error">
          {state.error}
        </p>
      ) : null}
      <button
        type="submit"
        disabled={pending || !matches}
        className="h-12 rounded-md bg-error px-6 font-medium text-paper hover:opacity-90 disabled:opacity-60 sm:self-start"
      >
        {pending ? "Deleting…" : "Delete my account"}
      </button>
    </form>
  );
}
