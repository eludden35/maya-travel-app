# ADR 0009: Trips go to real places

- **Status:** Accepted
- **Date:** 2026-12-29
- **Deciders:** Founder (pick from real places, public trips need one, Geoapify); engineering (the rest)
- **Supersedes:** the place lookup in [ADR 0006](0006-map-and-place-lookup.md)

## Why

A destination was free text, looked up once after saving by taking the first hit. "Paris" could pin the wrong Paris, and a typo silently had no pin.

## Decision

- **The organizer picks from a list** as they type, and sees the pin before saving. Typed words that aren't picked can't be saved.
- **Geoapify answers the search**, through `places.search` on Convex. OpenStreetMap's public Nominatim forbids search-as-you-type.
- **The server issues the place ids.** Each result is kept in `geoPlaces`, and `trips.create` / `trips.update` take only that row's id. The label and position come from the row, never from the browser, so nobody can make a place up.
- **Each search asks two Geoapify endpoints.** Checked with real answers on 2026-12-29: `autocomplete` handles half-typed words and typos but doesn't return Bali, Santorini or the real Eiffel Tower; `search` does, but not typos. The answers are joined, low-confidence rows dropped, and the best known come first. If one fails, the other's answer is used and kept for a day.
- **No streets, buildings, postcodes or lodging.** A public trip must not be able to say where someone is staying. Districts are allowed, because people do travel to Brooklyn. Unknown kinds are dropped (`convex/lib/places.ts`).
- **Public trips need a place.** Private and unlisted ones can be "not decided yet".
- **Older trips keep their typed destination and best-guess pin** until the organizer picks. The trip page shows a map only for a picked place.

## Limits

- Geoapify's free plan: 3,000 requests a day and 5 a second, for the whole app. Each new search is two requests, so about 1,500 searches a day. Each person gets 120 an hour and 300 a day. The form waits for a pause in typing, and answers are kept for 30 days (a day when nothing was found).
- The free plan requires "Powered by Geoapify" beside the results, and OpenStreetMap's credit always. Both show on the form and the maps.
- Without `GEOAPIFY_API_KEY`, or when Geoapify is down, trips still save as not decided yet, but none can newly become public.

## Not confirmed

- Geoapify's homepage says results may be stored; its formal terms don't mention it. Ask them before paid use.
- Neither endpoint finds some parks and islands by their short name ("yosemite", "maui"). "Yosemite National Park" and "Maui Hawaii" work, and the form says to add more words.
- `bbox` isn't documented for this endpoint. When it's missing, the map zooms by the kind of place.

## Changing provider

Only `convex/lib/places.ts` (reading the reply) and the request in `places.search` know Geoapify.
