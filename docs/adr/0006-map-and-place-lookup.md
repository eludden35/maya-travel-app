# ADR 0006: The map and place lookup

- **Status:** Accepted for the map. The place lookup is superseded by [ADR 0009](0009-real-places.md)
- **Date:** 2026-12-29
- **Deciders:** Founder (a real interactive map); engineering (the providers)

## Decision

- **MapLibre GL draws the map** and **OpenFreeMap serves it**. OpenFreeMap needs no key or account and allows commercial use. It has no uptime guarantee. Attribution shows on the map and must stay.
- **The style is our own** (`components/jettison/map-style.ts`), in the paper palette.
- **OpenStreetMap's Nominatim turns a destination into a point**, on the server, once, after the organizer saves it.
- **Everything on the map is also in the list**, so the map failing costs nothing.

## Read this before changing the lookup

The public Nominatim server has a usage policy: https://operations.osmfoundation.org/policies/nominatim/

- At most one request a second for the whole app, not per user. `places.claim` keeps that pace.
- Identify the app in the User-Agent. Show OpenStreetMap's attribution.
- Cache results. `places` does.
- No autocomplete and no bulk lookups. Never call it as someone types.

If Jettison outgrows that, set `GEOCODER_URL` on Convex to a server with the same API, self-hosted or paid.

## Consequences

- A new trip's pin appears a few seconds after saving. A place that isn't found has no pin.
- Destinations of private trips are sent to Nominatim too, without the trip's name or anyone's identity. The privacy page says so.
