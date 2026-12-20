import { describe, expect, test } from "vitest";

import { api } from "./_generated/api";
import { as, newMember, newTest, type Test } from "./test.setup";

async function upload(t: Test, type = "image/jpeg") {
  return await t.run(async (ctx) => ctx.storage.store(new Blob([new Uint8Array([1, 2, 3, 4])], { type })));
}

describe("pre-moderated images", () => {
  test("a pending image is visible to its uploader and moderators only", async () => {
    const t = newTest();
    const ann = await newMember(t, "ann");
    const ben = await newMember(t, "ben");
    const mod = await newMember(t, "mod", { moderator: true });

    const url = await as(t, ann).mutation(api.images.generateUploadUrl, {});
    expect(url.status).toBe("ok");
    const storageId = await upload(t);
    const image = await as(t, ann).mutation(api.images.recordPending, { storageId, intendedUse: "post" });
    expect(image).toMatchObject({ state: "pending_review", mime_type: "image/jpeg", bytes: 4 });

    expect(await as(t, ben).query(api.images.get, { imageId: image!.id })).toBeNull();
    expect(await t.query(api.images.get, { imageId: image!.id })).toBeNull();
    expect(await as(t, ann).query(api.images.get, { imageId: image!.id })).not.toBeNull();
    expect(await as(t, mod).query(api.images.pendingQueue, {})).toHaveLength(1);
    expect(await as(t, ben).query(api.images.pendingQueue, {})).toEqual([]);

    expect(await as(t, ben).mutation(api.images.approve, { imageId: image!.id })).toBe("unauthorized");
    expect(await as(t, mod).mutation(api.images.approve, { imageId: image!.id })).toBe("ok");
    expect(await t.query(api.images.get, { imageId: image!.id })).toMatchObject({ state: "approved" });
    expect(await as(t, mod).mutation(api.images.reject, { imageId: image!.id, reason: "spam" })).toBe(
      "wrong_state",
    );
  });

  test("a rejected image stays hidden; the decision is audited", async () => {
    const t = newTest();
    const ann = await newMember(t, "ann");
    const mod = await newMember(t, "mod", { moderator: true });
    const image = await as(t, ann).mutation(api.images.recordPending, {
      storageId: await upload(t, "image/png"),
      intendedUse: "avatar",
    });
    expect(await as(t, mod).mutation(api.images.reject, { imageId: image!.id, reason: "nudity" })).toBe("ok");
    expect(await t.query(api.images.get, { imageId: image!.id })).toBeNull();
    const decisions = await t.run((ctx) => ctx.db.query("moderationDecisions").collect());
    expect(decisions).toMatchObject([{ verdict: "reject", rejectionReason: "nudity", reviewerKind: "human", reviewerId: mod }]);
  });

  test("only jpeg, webp and png are recorded", async () => {
    const t = newTest();
    const ann = await newMember(t, "ann");
    const storageId = await upload(t, "image/gif");
    expect(await as(t, ann).mutation(api.images.recordPending, { storageId, intendedUse: "post" })).toBeNull();
  });

  test("ten uploads an hour", async () => {
    const t = newTest();
    const ann = await newMember(t, "ann");
    for (let i = 0; i < 10; i++) {
      expect((await as(t, ann).mutation(api.images.generateUploadUrl, {})).status).toBe("ok");
    }
    expect((await as(t, ann).mutation(api.images.generateUploadUrl, {})).status).toBe("rate_limited");
  });
});
