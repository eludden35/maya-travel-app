import { v } from "convex/values";

import { internalMutation, mutation } from "./_generated/server";
import { currentUserId, profileOf } from "./lib/auth";
import { dropImage } from "./lib/media";
import { consumeRateLimit } from "./lib/rateLimit";
import { imageUse } from "./schema";

/**
 * Photo uploads (ADR 0004). The Next.js server re-encodes an upload with
 * sharp, which drops EXIF (GPS included), then:
 *   1. `generateUploadUrl` charges `images_upload` and returns a one-time
 *      Convex storage upload URL;
 *   2. it uploads the cleaned bytes there;
 *   3. `record` checks the stored file's type and size and records it.
 * A recorded photo is its uploader's alone until something uses it: a post,
 * a trip's cover or a profile photo, each of which decides who sees it.
 */

const MAX_BYTES = 10 * 1024 * 1024;
const MIME_TYPES = ["image/jpeg", "image/webp", "image/png"] as const;
const UNUSED_FOR_MS = 24 * 3600 * 1000;

export const generateUploadUrl = mutation({
  args: {},
  returns: v.object({
    status: v.string(),
    url: v.union(v.string(), v.null()),
    retryAfterSeconds: v.number(),
  }),
  handler: async (ctx) => {
    const userId = await currentUserId(ctx);
    if (userId === null || (await profileOf(ctx, userId)) === null) {
      return { status: "unauthorized", url: null, retryAfterSeconds: 0 };
    }
    const retryAfterSeconds = await consumeRateLimit(ctx, userId, "images_upload");
    if (retryAfterSeconds > 0) return { status: "rate_limited", url: null, retryAfterSeconds };
    return { status: "ok", url: await ctx.storage.generateUploadUrl(), retryAfterSeconds: 0 };
  },
});

export const record = mutation({
  args: {
    storageId: v.string(),
    use: imageUse,
    width: v.optional(v.union(v.number(), v.null())),
    height: v.optional(v.union(v.number(), v.null())),
  },
  returns: v.union(v.null(), v.string()),
  handler: async (ctx, args) => {
    const userId = await currentUserId(ctx);
    if (userId === null || (await profileOf(ctx, userId)) === null) return null;
    const storageId = ctx.db.system.normalizeId("_storage", args.storageId);
    const file = storageId ? await ctx.db.system.get(storageId) : null;
    if (storageId === null || file === null) return null;
    // A file belongs to whoever recorded it first; checked before anything
    // below can delete it.
    const taken = await ctx.db
      .query("images")
      .withIndex("by_storage", (q) => q.eq("storageId", storageId))
      .first();
    if (taken !== null) return null;
    const mimeType = MIME_TYPES.find((m) => m === file.contentType);
    if (mimeType === undefined || file.size <= 0 || file.size > MAX_BYTES) {
      await ctx.storage.delete(storageId);
      return null;
    }
    return await ctx.db.insert("images", {
      uploaderId: userId,
      storageId,
      use: args.use,
      attached: false,
      bytes: file.size,
      width: args.width ?? undefined,
      height: args.height ?? undefined,
      mimeType,
    });
  },
});

/** Delete uploads nobody used within a day (a postcard started, never sent). */
export const sweepUnused = internalMutation({
  args: {},
  returns: v.number(),
  handler: async (ctx) => {
    const unused = await ctx.db
      .query("images")
      .withIndex("by_attached", (q) =>
        q.eq("attached", false).lt("_creationTime", Date.now() - UNUSED_FOR_MS),
      )
      .take(200);
    for (const image of unused) await dropImage(ctx, image._id);
    return unused.length;
  },
});
