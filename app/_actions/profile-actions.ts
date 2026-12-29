"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import { getCurrentProfile, updateProfile } from "@/lib/profiles";

export type ProfileFormState = {
  error: { field: "display_name" | "bio" | null; message: string } | null;
};

/** Saves the caller's own profile; Convex takes the person from the session. */
export async function updateProfileAction(
  _previous: ProfileFormState,
  formData: FormData,
): Promise<ProfileFormState> {
  const text = (field: string) => {
    const value = formData.get(field);
    return typeof value === "string" ? value.trim() : "";
  };
  const result = await updateProfile({
    displayName: text("display_name"),
    bio: text("bio") || null,
    isDiscoverable: formData.get("is_discoverable") === "on",
  });
  if (!result.ok) {
    switch (result.error) {
      case "invalid_display_name":
        return { error: { field: "display_name", message: "Use 1 to 50 characters." } };
      case "invalid_bio":
        return { error: { field: "bio", message: "Keep it under 500 characters." } };
      case "unauthorized":
        return {
          error: { field: null, message: "Your session ended. Sign in again to keep going." },
        };
      default:
        return {
          error: { field: null, message: "Something went wrong, so that wasn't saved. Please try again." },
        };
    }
  }
  revalidatePath("/", "layout");
  const profile = await getCurrentProfile();
  redirect(profile ? `/profile/${profile.handle}` : "/");
}
