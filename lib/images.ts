import "server-only";

import sharp from "sharp";

import { api } from "@/convex/_generated/api";
import { runMutation } from "@/lib/convex/server";

/**
 * Photo uploads (ADR 0004), backed by convex/images.ts and Convex file
 * storage. This server re-encodes every upload with sharp, which drops EXIF
 * (GPS included), applies its rotation and caps its size, before anything is
 * stored. What comes back is an unused photo that only its uploader can
 * attach to a post, a trip's cover or their profile.
 */

const MAX_BYTES = 10 * 1024 * 1024;
/** Plenty for a full-width photo on a sharp screen. */
const MAX_EDGE = 2048;

export type PhotoUse = "avatar" | "cover" | "post";

export type UploadResult =
  | { ok: true; imageId: string }
  | {
      ok: false;
      error:
        | "rate_limited"
        | "invalid_image_type"
        | "file_too_large"
        | "storage_failed"
        | "unauthorized"
        | "unknown";
    };

async function clean(
  input: Buffer,
): Promise<{ bytes: Buffer; width: number; height: number } | null> {
  try {
    const { data, info } = await sharp(input, { failOn: "error" })
      .rotate()
      .resize({ width: MAX_EDGE, height: MAX_EDGE, fit: "inside", withoutEnlargement: true })
      .webp({ quality: 82 })
      .toBuffer({ resolveWithObject: true });
    return { bytes: data, width: info.width, height: info.height };
  } catch {
    return null;
  }
}

export async function uploadPhoto(file: File, use: PhotoUse): Promise<UploadResult> {
  if (file.size > MAX_BYTES) return { ok: false, error: "file_too_large" };
  if (file.size <= 0) return { ok: false, error: "invalid_image_type" };

  // Charge the limit first: re-encoding is the expensive part.
  const upload = await runMutation(api.images.generateUploadUrl, {}, "uploadPhoto");
  if (upload === null) return { ok: false, error: "unknown" };
  if (upload.status === "rate_limited") return { ok: false, error: "rate_limited" };
  if (upload.url === null) return { ok: false, error: "unauthorized" };

  const photo = await clean(Buffer.from(await file.arrayBuffer()));
  if (photo === null) return { ok: false, error: "invalid_image_type" };

  let storageId: string;
  try {
    const response = await fetch(upload.url, {
      method: "POST",
      headers: { "Content-Type": "image/webp" },
      body: new Uint8Array(photo.bytes),
    });
    if (!response.ok) throw new Error(`status ${response.status}`);
    ({ storageId } = (await response.json()) as { storageId: string });
  } catch (error) {
    console.error("uploadPhoto storage upload failed", error instanceof Error ? error.message : error);
    return { ok: false, error: "storage_failed" };
  }

  const imageId = await runMutation(
    api.images.record,
    { storageId, use, width: photo.width, height: photo.height },
    "uploadPhoto",
  );
  return imageId ? { ok: true, imageId } : { ok: false, error: "unknown" };
}
