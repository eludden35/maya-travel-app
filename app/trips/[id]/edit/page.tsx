import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { setTripCoverAction } from "@/app/_actions/photo-actions";
import { updateTripAction } from "@/app/_actions/trips-actions";
import { TripForm } from "@/app/trips/_components/trip-form";
import { AppShell } from "@/components/jettison/app-shell";
import { PhotoSetting } from "@/components/jettison/photo-setting";
import { TripCover } from "@/components/jettison/trip-cover";
import { PageHeader } from "@/components/jettison/page-header";
import { requireProfileFor } from "@/lib/profiles";
import { getTripById } from "@/lib/trips";
import { isRecordId } from "@/lib/record-id";

export const metadata: Metadata = {
  title: "Edit trip · Jettison",
};

/**
 * Edit a trip's name, dates and description (Bead tripplanner-718, test plan
 * S2 step 2). Organizer only: anyone else gets the same "not found" as for a
 * trip that doesn't exist. `update_trip` enforces the same rule.
 */
export default async function EditTripPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const profile = await requireProfileFor(isRecordId(id) ? `/trips/${id}/edit` : "/");

  if (!isRecordId(id)) {
    notFound();
  }
  const trip = await getTripById(id);
  if (!trip || trip.organizer_id !== profile.id) {
    notFound();
  }

  return (
    <AppShell profile={profile}>
      <div className="mx-auto max-w-xl">
        <PageHeader title="Edit trip" backHref={`/trips/${trip.id}`} backLabel="Back to the trip" />
        <div className="mb-5 rounded-xl border border-hairline bg-paper p-5 sm:p-7">
          <PhotoSetting
            label="Cover photo"
            use="cover"
            hasPhoto={trip.cover_url !== null}
            action={setTripCoverAction.bind(null, trip.id)}
          >
            <div className="aspect-[2/1] overflow-hidden rounded-lg">
              <TripCover tripId={trip.id} src={trip.cover_url} />
            </div>
          </PhotoSetting>
        </div>
        <div className="rounded-xl border border-hairline bg-paper p-5 pb-0 sm:p-7 sm:pb-0">
        <TripForm
          action={updateTripAction.bind(null, trip.id)}
          initialValues={{
            name: trip.name,
            description: trip.description ?? "",
            startDate: trip.start_date ?? "",
            endDate: trip.end_date ?? "",
            currency: trip.currency,
            destination: trip.destination ? { label: trip.destination, place: trip.place } : null,
            vibes: trip.vibes,
            stamp: trip.stamp ?? "",
            visibility: trip.visibility,
          }}
          currencyEditable={false}
          submitLabel="Save changes"
          pendingLabel="Saving…"
          cancelHref={`/trips/${trip.id}`}
        />
        </div>
      </div>
    </AppShell>
  );
}
