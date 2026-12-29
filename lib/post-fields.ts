/**
 * Post and report fields, shared by the post forms (client) and the post and
 * report Server Actions (server), so it stays free of backend and
 * `server-only` imports (Bead tripplanner-2o5.6).
 *
 * The backend is the authority: the functions in convex/posts.ts clean up
 * line breaks, trim, validate and answer with a status. The limits and
 * reasons here mirror them so a form can say so up front;
 * `lib/post-fields.test.ts` fails when the two drift apart.
 */

export type ReportReason =
  | "harassment"
  | "hate"
  | "private_info"
  | "sexual"
  | "spam"
  | "other";

export const POST_BODY_MAX = 2000;
export const MESSAGE_MAX = 2000;
export const COMMENT_MAX = 500;
export const CAPTION_MAX = 220;
export const ALT_MAX = 250;
export const PHOTOS_MAX = 10;
export const REPORT_NOTE_MAX = 500;
export const DECISION_NOTE_MAX = 1000;

/**
 * Why someone reports a post, in the order the report dialog lists them.
 * Taken from the Community Guidelines' prohibited content.
 */
export const REPORT_REASONS: readonly { code: ReportReason; label: string }[] = [
  { code: "harassment", label: "Harassment or threats" },
  { code: "hate", label: "Hate speech" },
  { code: "private_info", label: "Someone's private information" },
  { code: "sexual", label: "Sexual content" },
  { code: "spam", label: "Spam or a scam" },
  { code: "other", label: "Something else" },
];

export function reportReasonLabel(code: ReportReason): string {
  return REPORT_REASONS.find((reason) => reason.code === code)?.label ?? code;
}

/** A moderator's decision on a report. */
export type ReportDecision = "resolve" | "dismiss";

/** The text of a submitted post, as typed. The RPC trims and checks it. */
export function readPostBody(formData: FormData): string {
  const value = formData.get("body");
  return typeof value === "string" ? value : "";
}

/**
 * A submitted postcard: its uploaded photos, audience and moment. `null` when
 * the form was tampered with; Convex checks what the ids mean.
 */
export function readPostcard(formData: FormData): {
  photos: { imageId: string; alt: string }[];
  audience: "trip" | "followers" | "public";
  momentId: string | null;
} | null {
  let photos: unknown;
  try {
    photos = JSON.parse(readText(formData, "photos") || "[]");
  } catch {
    return null;
  }
  const isPhoto = (value: unknown): value is { imageId: string; alt: string } =>
    typeof value === "object" &&
    value !== null &&
    "imageId" in value &&
    "alt" in value &&
    typeof value.imageId === "string" &&
    typeof value.alt === "string";
  if (!Array.isArray(photos) || !photos.every(isPhoto)) return null;
  const audience = readText(formData, "audience");
  return {
    photos: photos.map(({ imageId, alt }) => ({ imageId, alt })),
    // Anything unexpected falls back to the smallest audience.
    audience: audience === "followers" || audience === "public" ? audience : "trip",
    momentId: readText(formData, "moment_id") || null,
  };
}

/** A submitted report: its reason, and its note or `null` when blank. */
export function readReport(formData: FormData): {
  reason: string;
  note: string | null;
} {
  return {
    reason: readText(formData, "reason"),
    note: readText(formData, "note") || null,
  };
}

/** A moderator's note on a decision, or `null` when blank. */
export function readDecisionNote(formData: FormData): string | null {
  return readText(formData, "note") || null;
}

function readText(formData: FormData, field: string): string {
  const value = formData.get(field);
  return typeof value === "string" ? value.trim() : "";
}
