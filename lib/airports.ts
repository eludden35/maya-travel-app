import "server-only";

import DATA from "@/lib/airports-data.json";

/**
 * Airports with an IATA code: name, city, country and where they are.
 * From the OpenFlights airport database (openflights.org), made available
 * under the Open Database License. Read on the server only: the list is
 * 400 KB and the browser asks for what it needs.
 */
export type Airport = { code: string; name: string; city: string; country: string; lat: number; lng: number };

const ROWS = DATA as [string, string, string, string, number, number][];
const BY_CODE = new Map<string, Airport>(
  ROWS.map(([code, name, city, country, lat, lng]) => [code, { code, name, city, country, lat, lng }]),
);

export function findAirport(code: string | null | undefined): Airport | null {
  return (code && BY_CODE.get(code.toUpperCase())) || null;
}

/** Up to `limit` airports for what someone typed: a code first, then cities and names that start with it, then ones that contain it. */
export function searchAirports(query: string, limit = 8): Airport[] {
  const q = query.trim().toLowerCase();
  if (q.length < 2) return [];
  const scored: { airport: Airport; score: number }[] = [];
  for (const airport of BY_CODE.values()) {
    const city = airport.city.toLowerCase();
    const name = airport.name.toLowerCase();
    const score =
      airport.code.toLowerCase() === q ? 0 : city === q ? 1 : city.startsWith(q) ? 2 : name.startsWith(q) ? 3 : city.includes(q) || name.includes(q) ? 4 : -1;
    if (score === -1) continue;
    // Big airports tend to be the "International" ones; put them ahead within a tier.
    scored.push({ airport, score: score * 2 + (name.includes("international") ? 0 : 1) });
  }
  return scored.sort((a, b) => a.score - b.score || a.airport.city.localeCompare(b.airport.city)).slice(0, limit).map(({ airport }) => airport);
}
