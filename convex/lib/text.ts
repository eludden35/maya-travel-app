/**
 * Input rules ported from the SQL CHECKs and `private.*_problem` functions.
 * Lengths count code points, like Postgres `char_length`.
 */

const CONTROL_CHARS = /[\u0000-\u001F\u007F-\u009F]/;

export function charLength(text: string): number {
  return [...text].length;
}

/** `btrim(text, E' \t\r\n')`. */
export function trimLine(text: string | null | undefined): string {
  return (text ?? "").replace(/^[ \t\r\n]+|[ \t\r\n]+$/g, "");
}

/** `btrim(text)`: spaces only. */
export function trimSpaces(text: string | null | undefined): string {
  return (text ?? "").replace(/^ +| +$/g, "");
}

export function hasControlChars(text: string): boolean {
  return CONTROL_CHARS.test(text);
}

/** `private.clean_multiline_text`: normalize newlines, trim blank edges. */
export function cleanMultilineText(text: string | null | undefined): string {
  return (text ?? "")
    .replace(/\r\n/g, "\n")
    .replace(/\r/g, "\n")
    .replace(/^[ \t\n]+|[ \t\n]+$/g, "");
}

/** `private.is_valid_multiline_text`: 1..max code points, tabs and newlines allowed. */
export function isValidMultilineText(text: string, max: number): boolean {
  const length = charLength(text);
  return length >= 1 && length <= max && !hasControlChars(text.replace(/[\t\n]/g, ""));
}

export const HANDLE_SHAPE = /^[a-z0-9_]{3,30}$/;
export const TOS_VERSION_SHAPE = /^v[0-9]+\.[0-9]+-[0-9]{4}-[0-9]{2}-[0-9]{2}$/;

export const SUPPORTED_CURRENCIES = ["USD", "CAD", "MXN", "EUR", "GBP", "AUD"] as const;

export function isSupportedCurrency(currency: string): boolean {
  return (SUPPORTED_CURRENCIES as readonly string[]).includes(currency);
}

const ISO_DATE = /^(\d{4})-(\d{2})-(\d{2})$/;

/** A real calendar date between 1900-01-01 and 2999-12-31. */
export function isTripDate(date: string): boolean {
  const match = ISO_DATE.exec(date);
  if (!match) return false;
  const [, y, m, d] = match.map(Number) as [number, number, number, number];
  const parsed = new Date(Date.UTC(y, m - 1, d));
  return (
    parsed.getUTCFullYear() === y &&
    parsed.getUTCMonth() === m - 1 &&
    parsed.getUTCDate() === d &&
    date >= "1900-01-01" &&
    date <= "2999-12-31"
  );
}

/** `private.trip_details_problem`. */
export function tripDetailsProblem(
  name: string,
  description: string | null,
  startDate: string | null,
  endDate: string | null,
): "invalid_name" | "invalid_description" | "invalid_dates" | null {
  const nameLength = charLength(name);
  if (nameLength < 1 || nameLength > 120 || hasControlChars(name)) {
    return "invalid_name";
  }
  if (description !== null && charLength(description) > 2000) {
    return "invalid_description";
  }
  if (
    (startDate !== null && !isTripDate(startDate)) ||
    (endDate !== null && !isTripDate(endDate)) ||
    (startDate !== null && endDate !== null && endDate < startDate)
  ) {
    return "invalid_dates";
  }
  return null;
}

export const TRIP_DESTINATION_MAX = 80;
export const TRIP_STAMP_MAX = 20;
export const TRIP_VIBES_MAX = 3;

/** The moods a trip can carry, in picker order. */
export const TRIP_VIBES = [
  "City",
  "Coast",
  "Desert",
  "Mountains",
  "Snow",
  "Pool",
  "Hike",
  "Drive",
  "Food",
  "Nightlife",
  "Culture",
  "Stars",
  "Camping",
  "Family",
  "Slow",
] as const;

/** Rules for how a trip looks on a postcard: destination, vibes and stamp. */
export function tripLookProblem(
  destination: string | null,
  vibes: readonly string[],
  stamp: string | null,
): "invalid_destination" | "invalid_vibes" | "invalid_stamp" | null {
  if (
    destination !== null &&
    (charLength(destination) > TRIP_DESTINATION_MAX || hasControlChars(destination))
  ) {
    return "invalid_destination";
  }
  if (
    vibes.length > TRIP_VIBES_MAX ||
    new Set(vibes).size !== vibes.length ||
    vibes.some((vibe) => !(TRIP_VIBES as readonly string[]).includes(vibe))
  ) {
    return "invalid_vibes";
  }
  if (stamp !== null && (charLength(stamp) > TRIP_STAMP_MAX || hasControlChars(stamp))) {
    return "invalid_stamp";
  }
  return null;
}

export const MAX_AMOUNT = 99_999_999_999;

export function isAmount(amount: number, min: number): boolean {
  return Number.isSafeInteger(amount) && amount >= min && amount <= MAX_AMOUNT;
}
