import { v } from "convex/values";

import type { Doc } from "./_generated/dataModel";
import { mutation, query, type MutationCtx, type QueryCtx } from "./_generated/server";
import { callerIsModerator, currentUserId, profileOf } from "./lib/auth";
import { consumeRateLimit } from "./lib/rateLimit";
import { normalizeId, iso } from "./lib/trips";
import { rejectionReason } from "./schema";

/**
 * Pre-moderated images (ADR 0002). The Next.js server strips EXIF and
 * re-encodes an upload with sharp, then:
 *   1. `generateUploadUrl` — charges `images_upload` and returns a one-time
 *      Convex storage upload URL;
 *   2. uploads the cleaned bytes there;
 *   3. `recordPending` — records the image as `pending_review`.
 * Nobody but the uploader and moderators can read an image or its file
 * until a moderator approves it (`approve`/`reject`, audited in
 * `moderationDecisions`).
 */

const MAX_BYTES = 10 * 1024 * 1024;
const MIME_TYPES = ["image/jpeg", "image/webp", "image/png"] as const;

const imageRow = v.object({
  id: v.string(),
  uploader_id: v.string(),
  state: v.string(),
  intended_use: v.string(),
  rejection_reason: v.union(v.string(), v.null()),
  bytes: v.number(),
  width: v.union(v.number(), v.null()),
  height: v.union(v.number(), v.null()),
  mime_type: v.string(),
  url: v.union(v.string(), v.null()),
  reviewed_at: v.union(v.string(), v.null()),
  created_at: v.string(),
});

async function toImageRow(ctx: QueryCtx | MutationCtx, image: Doc<"images">) {
  return {
    id: image._id as string,
    uploader_id: image.uploaderId as string,
    state: image.state,
    intended_use: image.intendedUse,
    rejection_reason: image.rejectionReason ?? null,
    bytes: image.bytes,
    width: image.width ?? null,
    height: image.height ?? null,
    mime_type: image.mimeType,
    url: await ctx.storage.getUrl(image.storageId),
    reviewed_at: image.reviewedAt === undefined ? null : iso(image.reviewedAt),
    created_at: iso(image._creationTime),
  };
}

export const generateUploadUrl = mutation({
  args: {},
  returns: v.object({ status: v.string(), url: v.union(v.string(), v.null()), retryAfterSeconds: v.number() }),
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

export const recordPending = mutation({
  args: {
    storageId: v.string(),
    intendedUse: v.union(v.literal("avatar"), v.literal("post")),
    width: v.optional(v.union(v.number(), v.null())),
    height: v.optional(v.union(v.number(), v.null())),
  },
  returns: v.union(v.null(), imageRow),
  handler: async (ctx, args) => {
    const userId = await currentUserId(ctx);
    if (userId === null) return null;
    const storageId = ctx.db.system.normalizeId("_storage", args.storageId);
    const file = storageId ? await ctx.db.system.get(storageId) : null;
    if (storageId === null || file === null) return null;
    const mimeType = MIME_TYPES.find((m) => m === file.contentType);
    if (mimeType === undefined || file.size <= 0 || file.size > MAX_BYTES) {
      await ctx.storage.delete(storageId);
      return null;
    }
    const taken = await ctx.db
      .query("images")
      .withIndex("by_uploader", (q) => q.eq("uploaderId", userId))
      .take(1000);
    if (taken.some((image) => image.storageId === storageId)) return null;
    const imageId = await ctx.db.insert("images", {
      uploaderId: userId,
      storageId,
      state: "pending_review",
      intendedUse: args.intendedUse,
      bytes: file.size,
      width: args.width ?? undefined,
      height: args.height ?? undefined,
      mimeType,
    });
    return await toImageRow(ctx, (await ctx.db.get(imageId))!);
  },
});

/** An approved image for anyone; a pending or rejected one for its uploader or a moderator. */
export const get = query({
  args: { imageId: v.string() },
  returns: v.union(v.null(), imageRow),
  handler: async (ctx, args) => {
    const imageId = normalizeId(ctx, "images", args.imageId);
    const image = imageId ? await ctx.db.get(imageId) : null;
    if (image === null) return null;
    if (
      image.state !== "approved" &&
      image.uploaderId !== (await currentUserId(ctx)) &&
      !(await callerIsModerator(ctx))
    ) {
      return null;
    }
    return await toImageRow(ctx, image);
  },
});

/** The review queue, oldest first. Moderators only. */
export const pendingQueue = query({
  args: {
    limit: v.optional(v.number()),
    intendedUse: v.optional(v.union(v.literal("avatar"), v.literal("post"))),
  },
  returns: v.array(imageRow),
  handler: async (ctx, { limit, intendedUse }) => {
    if (!(await callerIsModerator(ctx))) return [];
    const wanted = Math.min(Math.max(Math.trunc(limit ?? 50), 1), 200);
    const images = [];
    for (const state of ["pending_media", "pending_review"] as const) {
      for await (const image of ctx.db
        .query("images")
        .withIndex("by_state", (q) => q.eq("state", state))) {
        if (images.length >= wanted) break;
        if (intendedUse === undefined || image.intendedUse === intendedUse) images.push(image);
      }
    }
    images.sort((a, b) => a._creationTime - b._creationTime);
    return await Promise.all(images.slice(0, wanted).map((image) => toImageRow(ctx, image)));
  },
});

export const approve = mutation({
  args: { imageId: v.string(), notes: v.optional(v.string()) },
  returns: v.string(),
  handler: async (ctx, args) => {
    const userId = await currentUserId(ctx);
    if (userId === null || !(await callerIsModerator(ctx))) return "unauthorized";
    const imageId = normalizeId(ctx, "images", args.imageId);
    const image = imageId ? await ctx.db.get(imageId) : null;
    if (image === null) return "not_found";
    if (image.state !== "pending_media" && image.state !== "pending_review") return "wrong_state";
    await ctx.db.patch(image._id, { state: "approved", reviewedAt: Date.now(), reviewedBy: userId });
    await ctx.db.insert("moderationDecisions", {
      imageId: image._id,
      verdict: "approve",
      notes: args.notes?.slice(0, 1000),
      reviewerKind: "human",
      reviewerId: userId,
    });
    return "ok";
  },
});

export const reject = mutation({
  args: { imageId: v.string(), reason: rejectionReason, notes: v.optional(v.string()) },
  returns: v.string(),
  handler: async (ctx, args) => {
    const userId = await currentUserId(ctx);
    if (userId === null || !(await callerIsModerator(ctx))) return "unauthorized";
    const imageId = normalizeId(ctx, "images", args.imageId);
    const image = imageId ? await ctx.db.get(imageId) : null;
    if (image === null) return "not_found";
    if (image.state !== "pending_media" && image.state !== "pending_review") return "wrong_state";
    // The file stays, for audit, still readable only by the uploader and moderators.
    await ctx.db.patch(image._id, {
      state: "rejected",
      rejectionReason: args.reason,
      reviewedAt: Date.now(),
      reviewedBy: userId,
    });
    await ctx.db.insert("moderationDecisions", {
      imageId: image._id,
      verdict: "reject",
      rejectionReason: args.reason,
      notes: args.notes?.slice(0, 1000),
      reviewerKind: "human",
      reviewerId: userId,
    });
    return "ok";
  },
});
