import type { Doc, Id } from "../_generated/dataModel";
import type { MutationCtx, QueryCtx } from "../_generated/server";
import { normalizeId } from "./trips";

type Ctx = QueryCtx | MutationCtx;

/**
 * Photos (ADR 0004). A photo's address is unguessable and handed out only by
 * functions that first check the reader may see what it's attached to.
 */

export async function imageUrl(ctx: Ctx, imageId: Id<"images"> | undefined): Promise<string | null> {
  const image = imageId ? await ctx.db.get(imageId) : null;
  return image ? await ctx.storage.getUrl(image.storageId) : null;
}

/** The caller's own upload, not used anywhere yet; marks it used. */
export async function claimImage(
  ctx: MutationCtx,
  userId: Id<"users">,
  rawId: string,
  use: Doc<"images">["use"],
): Promise<Id<"images"> | null> {
  const imageId = normalizeId(ctx, "images", rawId);
  const image = imageId ? await ctx.db.get(imageId) : null;
  if (image === null || image.uploaderId !== userId || image.use !== use || image.attached) {
    return null;
  }
  await ctx.db.patch(image._id, { attached: true });
  return image._id;
}

/** Delete a photo and its file. */
export async function dropImage(ctx: MutationCtx, imageId: Id<"images"> | undefined) {
  const image = imageId ? await ctx.db.get(imageId) : null;
  if (image === null) return;
  await ctx.storage.delete(image.storageId);
  await ctx.db.delete(image._id);
}
