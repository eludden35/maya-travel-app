import { uploadPhotoAction, type PhotoUploadState } from "@/app/_actions/photo-actions";

/** What the file picker offers. iPhones turn HEIC photos into JPEG for it. */
export const PHOTO_TYPES = "image/jpeg,image/png,image/webp";

const MAX_EDGE = 2048;

/**
 * Shrink a photo in the browser, then upload it. A phone photo is often
 * bigger than a request may be (4.5 MB on Vercel), and drawing it on a canvas
 * also leaves its location behind before it's sent.
 */
export async function sendPhoto(
  file: File,
  use: "avatar" | "cover" | "post",
): Promise<PhotoUploadState> {
  const photo = await shrink(file);
  if (photo === null) {
    return { error: "That photo couldn't be read. Try a JPEG, PNG or WebP." };
  }
  const form = new FormData();
  form.set("photo", new File([photo], "photo.jpg", { type: "image/jpeg" }));
  form.set("use", use);
  try {
    return await uploadPhotoAction(form);
  } catch {
    return { error: "The photo didn't upload. Check your connection and try again." };
  }
}

async function shrink(file: File): Promise<Blob | null> {
  try {
    const bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
    const scale = Math.min(1, MAX_EDGE / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(bitmap.width * scale));
    canvas.height = Math.max(1, Math.round(bitmap.height * scale));
    const context = canvas.getContext("2d");
    if (context === null) return null;
    // JPEG has no transparency; paper shows through instead of black.
    context.fillStyle = "#faf7f2";
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    bitmap.close();
    return await new Promise((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.88));
  } catch {
    return null;
  }
}
