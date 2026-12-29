/** How an itinerary reads: moments under their day, times on a 12-hour clock. */

export function groupByDay<M extends { date: string | null }>(
  moments: readonly M[],
): { day: string | null; moments: M[] }[] {
  const days = new Map<string | null, M[]>();
  for (const moment of moments) {
    const planned = days.get(moment.date);
    if (planned) planned.push(moment);
    else days.set(moment.date, [moment]);
  }
  return [...days].map(([day, planned]) => ({ day, moments: planned }));
}

/** "Thursday, June 10". A calendar date, so no time zone moves it. */
export function formatMomentDay(day: string | null): string {
  if (day === null) return "Not scheduled";
  return new Intl.DateTimeFormat("en-US", {
    weekday: "long",
    month: "long",
    day: "numeric",
    timeZone: "UTC",
  }).format(new Date(`${day}T00:00:00Z`));
}

/** "09:10" → "9:10 AM". */
export function formatMomentTime(time: string): string {
  const [hour, minute] = time.split(":").map(Number) as [number, number];
  return `${hour % 12 || 12}:${String(minute).padStart(2, "0")} ${hour < 12 ? "AM" : "PM"}`;
}
