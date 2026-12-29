"use client";

import {
  useActionState,
  useEffect,
  useId,
  useState,
  type FormEvent,
} from "react";

import type { PaymentFormState } from "@/app/_actions/trip-money-actions";
import {
  BIG_ACTION,
  PAGE_ACTIONS,
  SHEET_ACTIONS,
  type SheetMember,
} from "@/app/trips/_components/expense-sheet";
import { MoneySheet, useFinishSheet } from "@/app/trips/_components/money-sheet";
import { ArrowIcon } from "@/components/jettison/icons";
import { readPaymentForm, type PaymentField } from "@/lib/expense-fields";
import {
  currencySymbol,
  formatMoney,
  parseMoney,
  toMoneyInput,
  type CurrencyCode,
} from "@/lib/money";

type RecordPayment = (
  state: PaymentFormState,
  formData: FormData,
) => Promise<PaymentFormState>;

export type SuggestedDraft = {
  fromId: string;
  toId: string;
  amount: number;
  /** "Bob pays you", as the suggestion reads. */
  summary: string;
};

const FIELD =
  "rounded-lg border border-hairline bg-paper text-ink focus-visible:outline-2 focus-visible:outline-ember";

/**
 * Mark as paid (Bead tripplanner-2o5.5; test plan S5). From a suggested
 * payment the two people are set and the amount is filled in, and can be
 * changed: a partial payment or an overpayment records as entered. The manual
 * form picks the other person and which way the money went. Only the two
 * people in a payment can record it, so the viewer is always one of them.
 */
export function PaymentSheet({
  action,
  currency,
  viewerId,
  others,
  suggestion,
  trigger,
  triggerAriaLabel,
  triggerClassName,
}: {
  action: RecordPayment;
  currency: CurrencyCode;
  viewerId: string;
  others: SheetMember[];
  suggestion: SuggestedDraft | null;
  trigger: string;
  triggerAriaLabel?: string;
  triggerClassName: string;
}) {
  return (
    <MoneySheet
      trigger={trigger}
      triggerAriaLabel={triggerAriaLabel}
      triggerClassName={triggerClassName}
      title="Mark as paid"
    >
      <PaymentForm
        action={action}
        currency={currency}
        viewerId={viewerId}
        others={others}
        suggestion={suggestion}
      />
    </MoneySheet>
  );
}

/** The form itself: in a sheet, or on /trips/[id]/pay. */
export function PaymentForm({
  action,
  currency,
  viewerId,
  others,
  suggestion,
  layout = "sheet",
}: {
  layout?: "sheet" | "page";
  action: RecordPayment;
  currency: CurrencyCode;
  viewerId: string;
  others: SheetMember[];
  suggestion: SuggestedDraft | null;
}) {
  const [state, formAction, pending] = useActionState(action, {
    error: null,
    saved: 0,
  });
  const [problem, setProblem] = useState<{
    field: PaymentField;
    message: string;
  } | null>(null);
  const [direction, setDirection] = useState<"paid" | "received">("paid");
  const [personId, setPersonId] = useState(others[0]?.id ?? "");
  const [amountText, setAmountText] = useState(
    suggestion ? toMoneyInput(suggestion.amount, currency) : "",
  );
  const id = useId();
  const finish = useFinishSheet();

  useEffect(() => {
    if (state.saved > 0) {
      finish("Payment marked as paid.");
    }
  }, [state.saved, finish]);

  const typed = parseMoney(amountText, currency);
  const shownError = problem ?? state.error;
  const amountError = shownError?.field === "amount" ? shownError.message : null;
  const otherError = shownError && shownError.field !== "amount" ? shownError.message : null;

  const fromId =
    suggestion?.fromId ?? (direction === "paid" ? viewerId : personId);
  const toId = suggestion?.toId ?? (direction === "paid" ? personId : viewerId);

  const check = (event: FormEvent<HTMLFormElement>) => {
    const form = event.currentTarget;
    const read = readPaymentForm(new FormData(form), currency);
    if (read.ok) {
      setProblem(null);
      return;
    }
    event.preventDefault();
    setProblem({ field: read.field, message: read.message });
    const field = form.elements.namedItem(read.field);
    if (field instanceof HTMLElement) {
      field.focus();
    }
  };

  const page = layout === "page";
  const symbol = currencySymbol(currency);

  return (
    <form
      action={formAction}
      onSubmit={check}
      noValidate
      className={page ? "flex flex-col gap-5" : "flex flex-col gap-6 px-6 pt-5"}
    >
      <input type="hidden" name="from_id" value={fromId} />
      <input type="hidden" name="to_id" value={toId} />

      {suggestion ? (
        page ? null : (
          <p className="font-display text-xl leading-snug wrap-anywhere">
            {suggestion.summary}
          </p>
        )
      ) : (
        <>
          <fieldset className="m-0 flex min-w-0 flex-col gap-1.5 border-0 p-0">
            <legend className="mb-1.5 text-sm font-medium text-ink">Which way did it go?</legend>
            <div className="grid grid-cols-2 gap-1 rounded-lg bg-card p-1">
              <DirectionChoice
                label="I paid"
                value="paid"
                current={direction}
                onChoose={setDirection}
              />
              <DirectionChoice
                label="I got paid"
                value="received"
                current={direction}
                onChoose={setDirection}
              />
            </div>
          </fieldset>
          <div className="flex flex-col gap-1.5">
            <label htmlFor={`${id}-person`} className="text-sm font-medium text-ink">
              {direction === "paid" ? "Who did you pay?" : "Who paid you?"}
            </label>
            <select
              id={`${id}-person`}
              name="person"
              value={personId}
              onChange={(event) => setPersonId(event.target.value)}
              className={`h-12 px-3 ${FIELD}`}
            >
              {others.map((member) => (
                <option key={member.id} value={member.id}>
                  {member.name}
                </option>
              ))}
            </select>
          </div>
        </>
      )}

      <div className="flex flex-col gap-1.5">
        <label htmlFor={`${id}-amount`} className="text-sm font-medium text-ink">
          {page && suggestion ? "Amount paid" : "Amount"}{" "}
          <span className="font-normal text-secondary">in {currency}</span>
        </label>
        <div className="relative">
          <span
            aria-hidden="true"
            className="absolute top-1/2 left-3.5 -translate-y-1/2 font-display text-2xl text-ember"
          >
            {symbol}
          </span>
          <input
            id={`${id}-amount`}
            name="amount"
            type="text"
            inputMode="decimal"
            autoComplete="off"
            enterKeyHint="done"
            value={amountText}
            onChange={(event) => {
              setProblem(null);
              setAmountText(event.target.value);
            }}
            placeholder="0.00"
            aria-invalid={amountError ? true : undefined}
            aria-describedby={amountError ? `${id}-amount-error` : `${id}-amount-hint`}
            style={{ paddingLeft: `${1.4 + symbol.length * 0.95}rem` }}
            className={`h-16 w-full pr-3.5 font-display text-3xl tabular-nums placeholder:text-secondary/60 ${FIELD}`}
          />
        </div>
        {amountError ? (
          <span id={`${id}-amount-error`} role="alert" className="text-sm text-error">
            {amountError}
          </span>
        ) : (
          <span id={`${id}-amount-hint`} className="text-sm text-secondary">
            Enter what actually changed hands, even if it&apos;s part of what&apos;s owed.
          </span>
        )}
      </div>

      <p className="text-sm text-secondary">
        Jettison doesn&apos;t move the money. This counts toward balances right
        away, and either of you can void it if it&apos;s wrong.
      </p>

      <div className={page ? PAGE_ACTIONS : SHEET_ACTIONS}>
        {otherError ? (
          <p role="alert" className="text-sm text-error">
            {otherError}
          </p>
        ) : null}
        <button type="submit" disabled={pending} className={BIG_ACTION}>
          <span>{pending ? "Marking…" : "Mark as paid"}</span>
          <span aria-hidden="true" className="inline-flex items-center gap-2 tabular-nums">
            {typed.ok && typed.amount > 0 ? formatMoney(typed.amount, currency) : null}
            <ArrowIcon />
          </span>
        </button>
      </div>
    </form>
  );
}

function DirectionChoice({
  label,
  value,
  current,
  onChoose,
}: {
  label: string;
  value: "paid" | "received";
  current: "paid" | "received";
  onChoose: (value: "paid" | "received") => void;
}) {
  const checked = current === value;
  return (
    <label
      className={`flex min-h-11 items-center justify-center rounded text-sm font-medium has-focus-visible:outline-2 has-focus-visible:outline-ember ${
        checked ? "bg-ink text-paper" : "text-secondary"
      }`}
    >
      <input
        type="radio"
        name="direction"
        checked={checked}
        onChange={() => onChoose(value)}
        className="sr-only"
      />
      {label}
    </label>
  );
}
