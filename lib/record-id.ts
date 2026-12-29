/**
 * Convex document ids: lowercase base32 (digits and letters), about 32
 * characters. Server Actions and pages receive ids from the client and from
 * URLs; check the shape first so junk never reaches a query or a URL. The
 * Convex functions normalize ids again and treat a wrong one as not found.
 */
const RECORD_ID_PATTERN = /^[0-9a-z]{24,40}$/;

export function isRecordId(value: unknown): value is string {
  return typeof value === "string" && RECORD_ID_PATTERN.test(value);
}
