import type { Metadata } from "next";

import { createTripAction } from "@/app/_actions/trips-actions";
import { TripForm } from "@/app/trips/_components/trip-form";
import { AppShell } from "@/components/jettison/app-shell";
import { PageHeader } from "@/components/jettison/page-header";
import { requireProfileFor } from "@/lib/profiles";
import { DEFAULT_TRIP_CURRENCY } from "@/lib/trip-fields";

export const metadata: Metadata = {
  title: "Plan a trip · Jettison",
};

/**
 * Plan a trip (Bead tripplanner-718, test plan S2 step 1). Creates a private
 * trip through `create_trip`; the action redirects to the new trip's page.
 * Private only in UAT-1, so there is no visibility choice (S2-N1).
 */
export default async function NewTripPage() {
  const profile = await requireProfileFor("/trips/new");

  return (
    <AppShell profile={profile}>
      <div className="mx-auto max-w-xl">
        <PageHeader title="Plan a trip" backHref="/trips" backLabel="Back to your trips" />
        <div className="rounded-xl border border-hairline bg-paper p-5 pb-0 sm:p-7 sm:pb-0">
          <p className="mb-6 text-sm leading-relaxed text-secondary">
            Start with a name; the rest can wait. Trips are private: only the
            people you invite will see it.
          </p>
        <TripForm
          action={createTripAction}
          initialValues={{
            name: "",
            description: "",
            startDate: "",
            endDate: "",
            currency: DEFAULT_TRIP_CURRENCY,
            destination: "",
            vibes: [],
            stamp: "",
          }}
          currencyEditable
          submitLabel="Create trip"
          pendingLabel="Creating…"
          cancelHref="/trips"
        />
        </div>
      </div>
    </AppShell>
  );
}
