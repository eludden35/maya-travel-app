import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { addExpenseAndReturnAction } from "@/app/_actions/trip-money-actions";
import { ExpenseForm } from "@/app/trips/_components/expense-sheet";
import { toSheetMembers } from "@/app/trips/_components/trip-money";
import { AppShell } from "@/components/jettison/app-shell";
import { PageHeader } from "@/components/jettison/page-header";
import { isCurrencyCode } from "@/lib/money";
import { requireProfileFor } from "@/lib/profiles";
import { isRecordId } from "@/lib/record-id";
import { getTripById, getTripMembers } from "@/lib/trips";

export const metadata: Metadata = {
  title: "Add expense · Jettison",
};

/**
 * Add an expense, on a screen of its own (v0 design). Members only on every
 * visibility: anyone else gets the same "not found" as for no trip at all
 * (ADR 0002). The Convex function checks again.
 */
export default async function NewExpensePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const profile = await requireProfileFor(isRecordId(id) ? `/trips/${id}/expenses/new` : "/");
  if (!isRecordId(id)) notFound();
  const [trip, members] = await Promise.all([getTripById(id), getTripMembers(id)]);
  if (
    !trip ||
    !isCurrencyCode(trip.currency) ||
    !members.some((member) => member.profile_id === profile.id)
  ) {
    notFound();
  }
  const back = `/trips/${trip.id}?tab=money`;

  return (
    <AppShell profile={profile}>
      <div className="mx-auto max-w-2xl">
        <PageHeader title="Add expense" backHref={back} backLabel="Back to the trip" />
        <p className="mb-4 text-center text-sm wrap-anywhere text-secondary">{trip.name}</p>
        <ExpenseForm
          layout="page"
          action={addExpenseAndReturnAction.bind(null, trip.id)}
          currency={trip.currency}
          viewerId={profile.id}
          members={toSheetMembers(members, profile.id)}
          draft={null}
        />
      </div>
    </AppShell>
  );
}
