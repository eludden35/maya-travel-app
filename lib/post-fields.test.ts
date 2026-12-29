import { readFileSync } from "node:fs";

import { describe, expect, it } from "vitest";

import {
  ALT_MAX,
  CAPTION_MAX,
  COMMENT_MAX,
  DECISION_NOTE_MAX,
  MESSAGE_MAX,
  PHOTOS_MAX,
  POST_BODY_MAX,
  readDecisionNote,
  readPostBody,
  readPostcard,
  readReport,
  REPORT_NOTE_MAX,
  REPORT_REASONS,
  reportReasonLabel,
} from "@/lib/post-fields";

/** A Convex source file, as text. */
function source(path: string): string {
  return readFileSync(new URL(`../convex/${path}`, import.meta.url), "utf8");
}

describe("REPORT_REASONS", () => {
  it("lists exactly the backend's report reasons, in its order", () => {
    const definition = source("schema.ts").match(
      /export const reportReason = v\.union\(([\s\S]*?)\);/,
    );
    expect(definition).not.toBeNull();
    const codes = [...definition![1].matchAll(/v\.literal\("([a-z_]+)"\)/g)].map(
      (match) => match[1],
    );
    expect(REPORT_REASONS.map((reason) => reason.code)).toEqual(codes);
  });

  it("gives every reason a label", () => {
    expect(reportReasonLabel("private_info")).toBe(
      "Someone's private information",
    );
    expect(new Set(REPORT_REASONS.map((reason) => reason.label)).size).toBe(
      REPORT_REASONS.length,
    );
  });
});

describe("limits", () => {
  it("match the limits the backend checks", () => {
    const posts = source("posts.ts");
    expect(posts).toContain(`NOTE_MAX = ${POST_BODY_MAX};`);
    expect(posts).toContain(`CAPTION_MAX = ${CAPTION_MAX};`);
    expect(posts).toContain(`ALT_MAX = ${ALT_MAX};`);
    expect(posts).toContain(`MAX_PHOTOS = ${PHOTOS_MAX};`);
    expect(source("comments.ts")).toContain(`COMMENT_MAX = ${COMMENT_MAX};`);
    expect(source("messages.ts")).toContain(`MESSAGE_MAX = ${MESSAGE_MAX};`);
    expect(source("lib/reports.ts")).toContain(`isValidMultilineText(note, ${REPORT_NOTE_MAX})`);
    expect(source("reports.ts")).toContain(`isValidMultilineText(note, ${DECISION_NOTE_MAX})`);
  });
});

describe("form readers", () => {
  const form = (fields: Record<string, string>) => {
    const data = new FormData();
    for (const [name, value] of Object.entries(fields)) {
      data.set(name, value);
    }
    return data;
  };

  it("passes a post's text through as typed, for the backend to clean", () => {
    expect(readPostBody(form({ body: "  Landing at 3\r\n" }))).toBe(
      "  Landing at 3\r\n",
    );
    expect(readPostBody(new FormData())).toBe("");
  });

  it("trims a report and drops a blank note", () => {
    expect(readReport(form({ reason: " spam ", note: "   " }))).toEqual({
      reason: "spam",
      note: null,
    });
    expect(readReport(form({ reason: "other", note: " Too loud " }))).toEqual({
      reason: "other",
      note: "Too loud",
    });
  });

  it("drops a blank decision note", () => {
    expect(readDecisionNote(form({ note: "\n " }))).toBeNull();
    expect(readDecisionNote(form({ note: " Took it down. " }))).toBe(
      "Took it down.",
    );
  });

  it("reads a postcard, falling back to the smallest audience", () => {
    const photos = [{ imageId: "a", alt: "A gate" }];
    expect(readPostcard(form({ photos: JSON.stringify(photos), audience: "public", moment_id: "m" }))).toEqual({
      photos,
      audience: "public",
      momentId: "m",
    });
    expect(readPostcard(form({ audience: "everyone" }))).toEqual({ photos: [], audience: "trip", momentId: null });
    expect(readPostcard(form({ photos: "nope" }))).toBeNull();
    expect(readPostcard(form({ photos: '[{"imageId":1}]' }))).toBeNull();
  });
});
