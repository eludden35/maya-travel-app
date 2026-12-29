import "server-only";

import sharp from "sharp";

import { api } from "@/convex/_generated/api";
import { readQuery, runMutation } from "@/lib/convex/server";

/**
 * Image upload + moderation pipeline (Bead tripplanner-s3a.4), backed by
 * convex/images.ts and Convex file storage.
 *
 * Strict pre-moderation (ADR 0002): no image is visible to anyone but its
 * uploader and moderators until a moderator approves it.
 *
 *   1. This server re-encodes the upload with sharp, which drops EXIF
 *      (including GPS) and auto-rotates, before anything is stored.
 *   2. `images.generateUploadUrl` charges `images_upload` (10 an hour) and
 *      hands back a one-time upload URL; the cleaned bytes go there.
 *   3. `images.recordPending` checks the stored file's type and size and
 *      records the image as `pending_review`.
 *   4. A moderator approves or rejects it (`markImageApproved` /
 *      `markImageRejected`), recorded in `moderationDecisions`.
 *
 * The CSAM-scan seam (s3a.5) sits between 1 and 3: `pending_media` is kept
 * for it. Image URLs come from `ctx.storage.getUrl`, unguessable, and the
 * functions hand them only to people allowed to see the image.
 */

export type ImageState = "pending_media" | "pending_review" | "approved" | "rejected";
export type RejectionReason =
  | "nudity"
  | "violence"
  | "minors"
  | "csam"
  | "unrelated_to_trip"
  | "spam"
  | "other";

export type ImageRow = {
  id: string;
  uploader_id: string;
  state: string;
  intended_use: string;
  rejection_reason: string | null;
  bytes: number;
  width: number | null;
  height: number | null;
  mime_type: string;
  url: string | null;
  reviewed_at: string | null;
  created_at: string;
};

const MAX_BYTES = 10 * 1024 * 1024;
type AcceptedMime = "image/jpeg" | "image/webp" | "image/png";

export type UploadResult =
  | { ok: true; image: ImageRow }
  | {
      ok: false;
      error:
        | "rate_limited"
        | "invalid_image_type"
        | "file_too_large"
        | "exif_strip_failed"
        | "storage_failed"
        | "unauthorized"
        | "unknown";
      retryAfterSeconds?: number;
    };

export type ApproveResult =
  | { ok: true }
  | { ok: false; error: "not_found" | "wrong_state" | "unauthorized" | "unknown" };

export type RejectResult =
  | { ok: true }
  | { ok: false; error: "not_found" | "wrong_state" | "unauthorized" | "unknown" };

type StripResult =
  | { ok: true; buffer: Buffer; mime: AcceptedMime; width: number | null; height: number | null }
  | { ok: false; error: "invalid_image_type" | "exif_strip_failed" };

/** Re-encode with sharp: drops every metadata block, applies EXIF rotation. */
async function stripExifAndReencode(input: Buffer): Promise<StripResult> {
  let pipeline: sharp.Sharp;
  let metadata: sharp.Metadata;
  try {
    pipeline = sharp(input, { failOn: "error" }).rotate();
    metadata = await pipeline.metadata();
  } catch {
    return { ok: false, error: "invalid_image_type" };
  }

  let mime: AcceptedMime;
  let buffer: Buffer;
  try {
    if (metadata.format === "jpeg" || metadata.format === "jpg") {
      mime = "image/jpeg";
      buffer = await pipeline.jpeg({ quality: 90 }).toBuffer();
    } else if (metadata.format === "webp") {
      mime = "image/webp";
      buffer = await pipeline.webp({ quality: 90 }).toBuffer();
    } else if (metadata.format === "png") {
      mime = "image/png";
      buffer = await pipeline.png().toBuffer();
    } else {
      return { ok: false, error: "invalid_image_type" };
    }
  } catch (err) {
    console.error(
      "stripExifAndReencode encode failed",
      err instanceof Error ? err.message : String(err),
    );
    return { ok: false, error: "exif_strip_failed" };
  }

  return {
    ok: true,
    buffer,
    mime,
    width: typeof metadata.width === "number" ? metadata.width : null,
    height: typeof metadata.height === "number" ? metadata.height : null,
  };
}

/** Upload an image for the signed-in user, as `pending_review`. */
export async function uploadPendingImage(
  file: File,
  opts: { intendedUse: "avatar" | "post" },
): Promise<UploadResult> {
  if (file.size > MAX_BYTES) {
    return { ok: false, error: "file_too_large" };
  }
  if (file.size <= 0) {
    return { ok: false, error: "invalid_image_type" };
  }

  const stripped = await stripExifAndReencode(Buffer.from(await file.arrayBuffer()));
  if (!stripped.ok) {
    return { ok: false, error: stripped.error };
  }

  const upload = await runMutation(api.images.generateUploadUrl, {}, "uploadPendingImage");
  if (upload === null) {
    return { ok: false, error: "unknown" };
  }
  if (upload.status === "rate_limited") {
    return { ok: false, error: "rate_limited", retryAfterSeconds: upload.retryAfterSeconds };
  }
  if (upload.status !== "ok" || upload.url === null) {
    return { ok: false, error: "unauthorized" };
  }

  let storageId: string;
  try {
    const response = await fetch(upload.url, {
      method: "POST",
      headers: { "Content-Type": stripped.mime },
      body: new Uint8Array(stripped.buffer),
    });
    if (!response.ok) {
      console.error("uploadPendingImage storage upload failed", response.status);
      return { ok: false, error: "storage_failed" };
    }
    ({ storageId } = (await response.json()) as { storageId: string });
  } catch (err) {
    console.error("uploadPendingImage storage upload failed", err instanceof Error ? err.message : String(err));
    return { ok: false, error: "storage_failed" };
  }

  const image = await runMutation(
    api.images.recordPending,
    { storageId, intendedUse: opts.intendedUse, width: stripped.width, height: stripped.height },
    "uploadPendingImage",
  );
  return image ? { ok: true, image } : { ok: false, error: "unknown" };
}

/** An approved image for anyone; a pending one only for its uploader or a moderator. */
export async function getImageById(id: string): Promise<ImageRow | null> {
  return await readQuery(api.images.get, { imageId: id }, "getImageById");
}

export async function markImageApproved(
  id: string,
  opts: { notes?: string } = {},
): Promise<ApproveResult> {
  const status = await runMutation(api.images.approve, { imageId: id, notes: opts.notes }, "markImageApproved");
  if (status === "ok") return { ok: true };
  if (status === "not_found" || status === "wrong_state" || status === "unauthorized") {
    return { ok: false, error: status };
  }
  return { ok: false, error: "unknown" };
}

export async function markImageRejected(
  id: string,
  opts: { reason: RejectionReason; notes?: string },
): Promise<RejectResult> {
  const status = await runMutation(
    api.images.reject,
    { imageId: id, reason: opts.reason, notes: opts.notes },
    "markImageRejected",
  );
  if (status === "ok") return { ok: true };
  if (status === "not_found" || status === "wrong_state" || status === "unauthorized") {
    return { ok: false, error: status };
  }
  return { ok: false, error: "unknown" };
}

/** The moderator review queue, oldest first. Empty for anyone else. */
export async function getPendingImageQueue(
  opts: { limit?: number; intendedUse?: "avatar" | "post" } = {},
): Promise<ImageRow[]> {
  return await readQuery(api.images.pendingQueue, opts, "getPendingImageQueue");
}
