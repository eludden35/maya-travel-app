/** Flights on the Plan tab (ADR 0008): the parts that are plain arithmetic. */

export type AirportInfo = { code: string; name: string; city: string; country: string; lat: number; lng: number };
export type FlightTarget = { airport: string; arrive_date: string | null; arrive_from: string | null; arrive_to: string | null; depart_date: string | null };
export type FlightRow = {
  user_id: string;
  direction: "arrive" | "depart";
  own: boolean;
  from: string | null;
  to: string | null;
  date: string | null;
  time: string | null;
  flight_no: string | null;
  note: string | null;
};

/**
 * A Google Flights search someone can open, filled in as far as we know.
 * Jettison doesn't search or book flights; this hands off to a site that does.
 */
export function flightSearchUrl(from: string, to: string, date: string | null, back: string | null): string {
  const words = [`Flights from ${from} to ${to}`, date ? `on ${date}` : "", date && back ? `through ${back}` : ""].filter(Boolean).join(" ");
  return `https://www.google.com/travel/flights?q=${encodeURIComponent(words)}`;
}

const minutes = (time: string) => Number(time.slice(0, 2)) * 60 + Number(time.slice(3, 5));

export type Fit = { tone: "good" | "note"; text: string };

/**
 * How an arrival sits against the suggested window. It's information, never
 * a verdict: landing outside the window is allowed.
 */
export function arrivalFit(flight: FlightRow, target: FlightTarget | null): Fit | null {
  if (target === null || flight.own || flight.direction !== "arrive") return null;
  if (flight.to && flight.to !== target.airport) return { tone: "note", text: `Lands at ${flight.to}` };
  if (target.arrive_date && flight.date && flight.date !== target.arrive_date) {
    return { tone: "note", text: flight.date < target.arrive_date ? "Lands a day or more early" : "Lands a day or more late" };
  }
  if (!flight.time || (!target.arrive_from && !target.arrive_to)) return target.arrive_date && flight.date ? { tone: "good", text: "Right day" } : null;
  const at = minutes(flight.time);
  const gap = (mins: number) => (mins < 60 ? `${mins} min` : `${Math.round(mins / 30) / 2} h`);
  if (target.arrive_from && at < minutes(target.arrive_from)) return { tone: "note", text: `${gap(minutes(target.arrive_from) - at)} before the window` };
  if (target.arrive_to && at > minutes(target.arrive_to)) return { tone: "note", text: `${gap(at - minutes(target.arrive_to))} after the window` };
  return { tone: "good", text: "In the window" };
}

const RAD = Math.PI / 180;

/** Great-circle distance in km and the compass bearing (degrees) from `center` to `point`. */
export function fromCenter(center: { lat: number; lng: number }, point: { lat: number; lng: number }): { km: number; bearing: number } {
  const [p1, p2, dl] = [center.lat * RAD, point.lat * RAD, (point.lng - center.lng) * RAD];
  const a = Math.sin((p2 - p1) / 2) ** 2 + Math.cos(p1) * Math.cos(p2) * Math.sin(dl / 2) ** 2;
  const km = 6371 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  const bearing = Math.atan2(Math.sin(dl) * Math.cos(p2), Math.cos(p1) * Math.sin(p2) - Math.sin(p1) * Math.cos(p2) * Math.cos(dl)) / RAD;
  return { km, bearing: (bearing + 360) % 360 };
}

/**
 * Where to draw an airport on a round map centred on the destination: true
 * direction, and distance squashed (square root) so a 300 km hop and an
 * 8,000 km haul both fit. Returns x and y in -1..1, north up.
 */
export function onRadar(center: { lat: number; lng: number }, point: { lat: number; lng: number }, farthestKm: number): { x: number; y: number; km: number } {
  const { km, bearing } = fromCenter(center, point);
  const r = farthestKm <= 0 ? 0 : Math.sqrt(Math.min(km, farthestKm) / farthestKm);
  return { x: r * Math.sin(bearing * RAD), y: -r * Math.cos(bearing * RAD), km };
}
