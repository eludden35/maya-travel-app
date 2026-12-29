import sharp from "sharp";

/** A real photo-sized JPEG for file inputs. */
export async function photo(name: string, color: string) {
  const buffer = await sharp({ create: { width: 1600, height: 1200, channels: 3, background: color } })
    .jpeg()
    .toBuffer();
  return { name, mimeType: "image/jpeg", buffer };
}
