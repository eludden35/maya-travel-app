import type { Metadata } from "next";

import { ProfileForm } from "@/app/settings/profile/profile-form";
import { AppShell } from "@/components/jettison/app-shell";
import { PageHeader } from "@/components/jettison/page-header";
import { requireProfileFor } from "@/lib/profiles";

export const metadata: Metadata = {
  title: "Edit profile · Jettison",
};

/** Your display name, bio and whether people can discover you. */
export default async function EditProfilePage() {
  const profile = await requireProfileFor("/settings/profile");
  const back = `/profile/${profile.handle}`;
  return (
    <AppShell profile={profile}>
      <div className="mx-auto max-w-xl">
        <PageHeader title="Edit profile" backHref={back} backLabel="Back to your profile" />
        <div className="rounded-xl border border-hairline bg-paper p-5 sm:p-7">
          <ProfileForm
            handle={profile.handle}
            displayName={profile.display_name}
            bio={profile.bio ?? ""}
            isDiscoverable={profile.is_discoverable}
          />
        </div>
      </div>
    </AppShell>
  );
}
