import type { Metadata } from "next";

import { setAvatarAction } from "@/app/_actions/photo-actions";
import { ProfileForm } from "@/app/settings/profile/profile-form";
import { Avatar } from "@/components/jettison/avatar";
import { AppShell } from "@/components/jettison/app-shell";
import { PhotoSetting } from "@/components/jettison/photo-setting";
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
        <div className="mb-5 rounded-xl border border-hairline bg-paper p-5 sm:p-7">
          <PhotoSetting
            label="Profile photo"
            use="avatar"
            hasPhoto={profile.avatar_url !== null}
            action={setAvatarAction}
          >
            <Avatar id={profile.id} name={profile.display_name} src={profile.avatar_url} size="xl" />
          </PhotoSetting>
        </div>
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
