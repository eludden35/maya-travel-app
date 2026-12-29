/**
 * How a trip looks on a postcard: its stamp, its cover, and whether it's
 * behind us. Pure, so cards render the same on the server and in tests.
 */

const STAMP_LINE_MAX = 12;

/**
 * The words on a trip's postage stamp, one or two short lines: what the
 * organizer chose, else the destination ("Lisbon, Portugal" → LISBON /
 * PORTUGAL), else the first words of the trip's name.
 */
export function stampLines(trip: {
  name: string;
  destination: string | null;
  stamp: string | null;
}): string[] {
  const source = trip.stamp ?? trip.destination ?? trip.name;
  const parts =
    trip.stamp === null && trip.destination?.includes(",")
      ? placeWords(trip.destination)
      : pairUp(source.trim().split(/\s+/));
  const lines = parts
    .map((part) => clip(part.trim().toUpperCase()))
    .filter((part) => part.length > 0);
  return lines.length > 0 ? lines : ["JTSN"];
}

/** A place and what it's in: its country, or its region when the country is too long to print. */
function placeWords(destination: string): string[] {
  const [place, ...within] = destination.split(",").map((part) => part.trim());
  const fits = within.toReversed().find((part) => Array.from(part).length <= STAMP_LINE_MAX);
  return [place!, fits ?? within.at(-1)!];
}

/** Whole words over two lines, as many as fit. */
function pairUp(words: string[]): string[] {
  const lines = ["", ""];
  let line = 0;
  for (const word of words) {
    const joined = lines[line] ? `${lines[line]} ${word}` : word;
    if (joined.length > STAMP_LINE_MAX && lines[line]) {
      line += 1;
      if (line > 1) break;
      lines[line] = word;
    } else {
      lines[line] = joined;
    }
  }
  return lines;
}

function clip(text: string): string {
  const letters = Array.from(text);
  return letters.length > STAMP_LINE_MAX
    ? letters.slice(0, STAMP_LINE_MAX).join("").trimEnd()
    : text;
}

/** A small stable number from an id, to pick a cover or avatar color. */
export function pickFrom(id: string, count: number): number {
  let hash = 0;
  for (const char of id) hash = (hash * 31 + char.charCodeAt(0)) >>> 0;
  return hash % count;
}

/** Over: its last known day is before `today` (yyyy-mm-dd). Undated trips aren't. */
export function isPastTrip(
  trip: { start_date: string | null; end_date: string | null },
  today: string,
): boolean {
  const last = trip.end_date ?? trip.start_date;
  return last !== null && last < today;
}

/** Upcoming soonest first with undated last; past, most recent first. */
export function splitTrips<T extends { start_date: string | null; end_date: string | null }>(
  trips: readonly T[],
  today: string,
): { upcoming: T[]; past: T[] } {
  const start = (trip: T) => trip.start_date ?? trip.end_date ?? "9999";
  const upcoming = trips
    .filter((trip) => !isPastTrip(trip, today))
    .sort((a, b) => start(a).localeCompare(start(b)));
  const past = trips
    .filter((trip) => isPastTrip(trip, today))
    .sort((a, b) => start(b).localeCompare(start(a)));
  return { upcoming, past };
}

/** Today as yyyy-mm-dd, in UTC. A trip only counts as over once it is everywhere. */
export function todayIso(now: Date = new Date()): string {
  return new Date(now.getTime() - 12 * 3_600_000).toISOString().slice(0, 10);
}
