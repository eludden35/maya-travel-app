import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { recordPaymentAndReturnAction } from "@/app/_actions/trip-money-actions";
import { BigMoney } from "@/app/trips/_components/big-money";
import { PaymentForm } from "@/app/trips/_components/payment-sheet";
import { loadMoney, toSheetMembers } from "@/app/trips/_components/trip-money";
import { AppShell } from "@/components/jettison/app-shell";
import { Avatar } from "@/components/jettison/avatar";
import { ForwardIcon, ShieldIcon } from "@/components/jettison/icons";
import { PageHeader } from "@/components/jettison/page-header";
import { StateCard } from "@/components/jettison/state-card";
import { formatMoney, isCurrencyCode } from "@/lib/money";
import { requireProfileFor } from "@/lib/profiles";
import { isRecordId } from "@/lib/record-id";
import { ledgerName, paymentLine, peopleFrom, suggestedPayments } from "@/lib/trip-money";
import { getTripById, getTripMembers } from "@/lib/trips";

export const metadata: Metadata = {
  title: "Pay my share · Jettison",
};

/**
 * Settle one payment (v0 design's "Pay my share"). Jettison keeps the record
 * and doesn't move money, so this says "Mark as paid" where the prototype
 * showed a card checkout.
 *
 * `?to=` picks which suggested payment when there are several; `?other=1`
 * records any other payment. Members only on every visibility (ADR 0002).
 */
export default async function PayPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ to?: string | string[]; other?: string | string[] }>;
}) {
  const { id } = await params;
  const profile = await requireProfileFor(isRecordId(id) ? `/trips/${id}/pay` : "/");
  if (!isRecordId(id)) notFound();
  const [trip, members] = await Promise.all([getTripById(id), getTripMembers(id)]);
  if (
    !trip ||
    !isCurrencyCode(trip.currency) ||
    !members.some((member) => member.profile_id === profile.id)
  ) {
    notFound();
  }
  const { currency } = trip;
  const back = `/trips/${trip.id}?tab=money`;
  const { to, other } = await searchParams;
  const data = await loadMoney(trip.id);

  const people = peopleFrom(members, data?.formerMembers ?? [], profile.id);
  const owed = data
    ? suggestedPayments(data.balances, profile.id).filter(
        (payment) => payment.from === profile.id && payment.canMark,
      )
    : [];
  const payment = other ? null : (owed.find((p) => p.to === to) ?? owed[0] ?? null);
  const others = toSheetMembers(members, profile.id).filter((member) => member.id !== profile.id);
  const payee = payment ? members.find((m) => m.profile_id === payment.to) : null;

  return (
    <AppShell profile={profile}>
      <div className="mx-auto max-w-xl">
        <PageHeader
          title={payment ? "Pay my share" : "Record a payment"}
          backHref={back}
          backLabel="Back to the trip"
        />
        <p className="mb-5 text-center text-sm wrap-anywhere text-secondary">{trip.name}</p>

        {data === null ? (
          <StateCard tone="problem" title="The money didn't load just now.">
            Nothing has changed. Refresh the page to try again.
          </StateCard>
        ) : !payment && others.length === 0 ? (
          <StateCard title="It's just you so far.">
            Once someone joins this trip, payments between you go here.
          </StateCard>
        ) : (
          <div className="flex flex-col gap-5">
            {payment && payee ? (
              <>
                <section aria-label="Who you're paying">
                  <p className="mb-2 text-sm text-secondary">To</p>
                  <Link
                    href={`/profile/${payee.handle}`}
                    className="flex items-center gap-3 rounded-xl border border-hairline bg-paper px-4 py-3 hover:border-ember/40"
                  >
                    <Avatar id={payee.profile_id} name={payee.display_name} src={payee.avatar_url} size="lg" />
                    <span className="min-w-0 flex-1">
                      <span className="block font-display text-lg leading-tight wrap-anywhere text-ink">
                        {payee.display_name}
                      </span>
                      <span className="block text-xs text-secondary">@{payee.handle}</span>
                    </span>
                    <ForwardIcon className="h-5 w-5 shrink-0 text-secondary" />
                  </Link>
                </section>
                <div className="receipt-edge flex flex-col items-center gap-2 bg-card px-5 pt-7 pb-9 text-center">
                  <p className="text-sm text-secondary">You owe</p>
                  <BigMoney amount={payment.amount} currency={currency} />
                </div>
              </>
            ) : null}

              <div className={payment ? "" : "rounded-xl border border-hairline bg-paper p-5 sm:p-7"}>
                <PaymentForm
                  key={payment?.to ?? "other"}
                  layout="page"
                  action={recordPaymentAndReturnAction.bind(null, trip.id)}
                  currency={currency}
                  viewerId={profile.id}
                  others={others}
                  suggestion={
                    payment
                      ? {
                          fromId: payment.from,
                          toId: payment.to,
                          amount: payment.amount,
                          summary: paymentLine(people(payment.from), people(payment.to), "pays"),
                        }
                      : null
                  }
                />
              </div>

            {payment && owed.length > 1 ? (
              <section aria-labelledby="also" className="rounded-xl border border-hairline bg-paper p-4">
                <h2 id="also" className="mb-1 text-sm font-medium text-ink">
                  You also owe
                </h2>
                <ul className="divide-y divide-hairline">
                  {owed
                    .filter((p) => p.to !== payment.to)
                    .map((p) => (
                      <li key={p.to}>
                        <Link
                          href={`/trips/${trip.id}/pay?to=${p.to}`}
                          className="flex min-h-12 items-center justify-between gap-3 text-sm text-ink hover:text-ember-deep"
                        >
                          <span className="wrap-anywhere">{ledgerName(people(p.to))}</span>
                          <span className="font-mono tabular-nums">
                            {formatMoney(p.amount, currency)}
                          </span>
                        </Link>
                      </li>
                    ))}
                </ul>
              </section>
            ) : null}

            <p className="flex items-start justify-center gap-2 text-xs text-secondary">
              <ShieldIcon className="h-4 w-4 shrink-0 text-success" />
              Only the people on this trip see amounts.
            </p>
          </div>
        )}
      </div>
    </AppShell>
  );
}
