"use server";

import { revalidatePath } from "next/cache";

import { uploadPhoto, type PhotoUse } from "@/lib/images";
import { setAvatar } from "@/lib/profiles";
import { isRecordId } from "@/lib/record-id";
import { setTripCover } from "@/lib/trips";

/**
 * Photo uploads (ADR 0004). The browser shrinks a photo first
 * (components/jettison/photo-upload.ts), so one fits a Server Action; the
 * server cleans it again whatever it was sent.
 */

export type PhotoUploadState = { imageId: string } | { error: string };

export async function uploadPhotoAction(formData: FormData): Promise<PhotoUploadState> {
  const file = formData.get("photo");
  const use = USES.find((candidate) => candidate === formData.get("use"));
  if (!(file instanceof File) || use === undefined) return { error: COPY.invalid_image_type };
  const result = await uploadPhoto(file, use);
  return result.ok ? { imageId: result.imageId } : { error: COPY[result.error] };
}

/** `null` removes the photo. Answers with a message only when it fails. */
export async function setAvatarAction(imageId: string | null): Promise<string | null> {
  if (imageId !== null && !isRecordId(imageId)) return COPY.unknown;
  if (!(await setAvatar(imageId))) return COPY.unknown;
  revalidatePath("/", "layout");
  return null;
}

export async function setTripCoverAction(
  tripId: string,
  imageId: string | null,
): Promise<string | null> {
  if (!isRecordId(tripId) || (imageId !== null && !isRecordId(imageId))) return COPY.unknown;
  if (!(await setTripCover(tripId, imageId))) return COPY.unknown;
  revalidatePath("/", "layout");
  return null;
}

const USES: readonly PhotoUse[] = ["avatar", "cover", "post"];

const COPY = {
  invalid_image_type: "That photo couldn't be read. Try a JPEG, PNG or WebP.",
  file_too_large: "That photo is too big. Try one under 10 MB.",
  rate_limited: "That's a lot of photos for one hour. Try again in a little while.",
  unauthorized: "Your session ended. Sign in again to keep going.",
  storage_failed: "The photo didn't upload. Please try again.",
  unknown: "Something went wrong. Please try again.",
} as const;
