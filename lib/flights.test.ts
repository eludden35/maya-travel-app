import { describe, expect, it } from "vitest";

import { arrivalFit, flightSearchUrl, fromCenter, onRadar, type FlightRow } from "./flights";

const NAP = { lat: 40.886, lng: 14.291 };
const JFK = { lat: 40.64, lng: -73.779 };
const FCO = { lat: 41.8, lng: 12.239 };
const target = { airport: "NAP", arrive_date: "2027-06-10", arrive_from: "12:00", arrive_to: "17:00", depart_date: "2027-06-17" };
const flight = (over: Partial<FlightRow>): FlightRow => ({ user_id: "u", direction: "arrive", own: false, from: "JFK", to: "NAP", date: "2027-06-10", time: "14:05", flight_no: null, note: null, ...over });

describe("flights", () => {
  it("builds a search link, with as much as is known", () => {
    expect(flightSearchUrl("JFK", "NAP", "2027-06-10", "2027-06-17")).toBe(
      "https://www.google.com/travel/flights?q=Flights%20from%20JFK%20to%20NAP%20on%202027-06-10%20through%202027-06-17",
    );
    expect(flightSearchUrl("JFK", "NAP", null, "2027-06-17")).toBe("https://www.google.com/travel/flights?q=Flights%20from%20JFK%20to%20NAP");
  });

  it("says how an arrival sits against the window, without judging", () => {
    expect(arrivalFit(flight({}), target)).toEqual({ tone: "good", text: "In the window" });
    expect(arrivalFit(flight({ time: "11:15" }), target)).toEqual({ tone: "note", text: "45 min before the window" });
    expect(arrivalFit(flight({ time: "19:30" }), target)).toEqual({ tone: "note", text: "2.5 h after the window" });
    expect(arrivalFit(flight({ date: "2027-06-09" }), target)?.text).toBe("Lands a day or more early");
    expect(arrivalFit(flight({ to: "FCO" }), target)?.text).toBe("Lands at FCO");
    expect(arrivalFit(flight({ time: null }), target)?.text).toBe("Right day");
    expect(arrivalFit(flight({ own: true }), target)).toBeNull();
    expect(arrivalFit(flight({ direction: "depart" }), target)).toBeNull();
    expect(arrivalFit(flight({}), null)).toBeNull();
  });

  it("measures distance and direction from the destination", () => {
    const ny = fromCenter(NAP, JFK);
    expect(ny.km).toBeGreaterThan(7000);
    expect(ny.km).toBeLessThan(7300);
    // New York is roughly north-west of Naples along the great circle.
    expect(ny.bearing).toBeGreaterThan(280);
    expect(ny.bearing).toBeLessThan(320);
    expect(fromCenter(NAP, FCO).km).toBeLessThan(250);
  });

  it("fits near and far airports on one round map", () => {
    const far = onRadar(NAP, JFK, 7200);
    const near = onRadar(NAP, FCO, 7200);
    expect(Math.hypot(far.x, far.y)).toBeCloseTo(1, 1);
    expect(far.x).toBeLessThan(0);
    expect(Math.hypot(near.x, near.y)).toBeGreaterThan(0.1);
    expect(Math.hypot(near.x, near.y)).toBeLessThan(0.3);
    expect(onRadar(NAP, NAP, 0)).toMatchObject({ x: 0, km: 0 });
  });
});
