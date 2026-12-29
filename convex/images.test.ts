import { describe, expect, test, vi } from "vitest";

import { api, internal } from "./_generated/api";
import { as, newMember, newTest, newUpload, newUser, storeFile } from "./test.setup";

describe("photo uploads", () => {
  test("only onboarded people get an upload address, sixty an hour", async () => {
    const t = newTest();
    expect((await t.mutation(api.images.generateUploadUrl, {})).status).toBe("unauthorized");
    const carol = await newUser(t, "carol@example.com");
    expect((await as(t, carol).mutation(api.images.generateUploadUrl, {})).status).toBe("unauthorized");
    const ann = await newMember(t, "ann");
    for (let i = 0; i < 60; i++) {
      expect((await as(t, ann).mutation(api.images.generateUploadUrl, {})).status).toBe("ok");
    }
    expect((await as(t, ann).mutation(api.images.generateUploadUrl, {})).status).toBe("rate_limited");
  });

  test("a file that isn't a photo is deleted; a file is recorded once, by one person", async () => {
    const t = newTest();
    const ann = await newMember(t, "ann");
    const ben = await newMember(t, "ben");
    const text = await storeFile(t, "text/html");
    expect(await as(t, ann).mutation(api.images.record, { storageId: text, use: "post" })).toBeNull();
    expect(await t.run((ctx) => ctx.db.system.get(text))).toBeNull();

    const storageId = await storeFile(t);
    expect(await as(t, ann).mutation(api.images.record, { storageId, use: "post" })).not.toBeNull();
    expect(await as(t, ben).mutation(api.images.record, { storageId, use: "post" })).toBeNull();
    expect(await t.run((ctx) => ctx.db.system.get(storageId))).not.toBeNull();
  });

  test("a photo works only for its uploader, once, and for what it was uploaded for", async () => {
    const t = newTest();
    const ann = await newMember(t, "ann");
    const ben = await newMember(t, "ben");
    const imageId = await newUpload(t, ann, "avatar");
    expect(await as(t, ben).mutation(api.profiles.setAvatar, { imageId })).toBe("invalid_photo");
    const cover = await newUpload(t, ann, "cover");
    expect(await as(t, ann).mutation(api.profiles.setAvatar, { imageId: cover })).toBe("invalid_photo");
    expect(await as(t, ann).mutation(api.profiles.setAvatar, { imageId })).toBe("ok");
    expect((await as(t, ann).query(api.profiles.me, {}))!.avatar_url).not.toBeNull();
    expect(await as(t, ann).mutation(api.profiles.setAvatar, { imageId })).toBe("invalid_photo");
    // Removing it deletes the file.
    expect(await as(t, ann).mutation(api.profiles.setAvatar, { imageId: null })).toBe("ok");
    expect((await as(t, ann).query(api.profiles.me, {}))!.avatar_url).toBeNull();
    expect((await t.run((ctx) => ctx.db.query("images").collect())).map((i) => i._id)).toEqual([cover]);
  });

  test("uploads nobody used are swept after a day", async () => {
    vi.useFakeTimers();
    try {
      const t = newTest();
      const ann = await newMember(t, "ann");
      await newUpload(t, ann, "post");
      const used = await newUpload(t, ann, "avatar");
      await as(t, ann).mutation(api.profiles.setAvatar, { imageId: used });
      expect(await t.mutation(internal.images.sweepUnused, {})).toBe(0);
      vi.advanceTimersByTime(25 * 3600 * 1000);
      expect(await t.mutation(internal.images.sweepUnused, {})).toBe(1);
      expect(await t.run((ctx) => ctx.db.query("images").collect())).toHaveLength(1);
    } finally {
      vi.useRealTimers();
    }
  });
});
