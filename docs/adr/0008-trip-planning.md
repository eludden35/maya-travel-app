# ADR 0008: Planning a trip together

- **Status:** Accepted
- **Date:** 2026-12-29
- **Decided by:** founder (plan doc "Jettison trip planning plan")

## Context

Jettison should be where a group plans the whole trip: where to stay, flights, what to do and how to get around. The founder's rule: the plan gives direction so people don't have to think much, and it never forces anyone.

## Decision

- **One building block, the group decision** (`convex/plan.ts`). Any member adds options and answers each with *Love it*, *Works for me* or *Not for me*. The app points to a suggested pick: most support, then fewest objections, then cheapest. The organizer and the **planners** they name lock one in.
- **Nobody is forced.** After a lock, everyone is going with the plan unless they tap *Doing my own thing*. They can say what instead. They're left out of that decision's cost.
- **It joins what exists.** A locked decision with a day goes on the itinerary. Its price becomes an ordinary expense when someone who paid taps *split it*: an equal split among the people going. Reopening removes the itinerary item and never touches the ledger.
- **Direction without thinking.** The top of the Plan tab names the one next step for the person looking (answer, add an option, lock, or wait) and shows how far along each part is. Two days before a decide-by date, the members who haven't answered get one in-app reminder (`plan.nudge`, hourly).
- **Things to do are never locked.** One idea board per trip. Anyone adds ideas and says *I'm in*, *Maybe* or *Skip*, by swiping a deck or tapping buttons. The organizer and planners put an idea on the itinerary with a day; that forces nobody.
- **Starter ideas are written by Claude** (`convex/planIdeas.ts`, model `claude-haiku-5-5`) when a planner asks and `ANTHROPIC_API_KEY` is set on the Convex deployment; without the key the button isn't shown. Only the destination, dates and vibes are sent. The reply is treated as data: short plain titles and notes only, no links. Each idea is marked as a suggestion and links to a web search, because the model can be wrong about a place. Six asks per person per day.
- **Flights are each person's own** (`convex/flights.ts`). Planners suggest an airport, a day and a window to land in; it's a suggestion and landing outside it is only shown, never refused. Each member adds their own flight there and home, or says they're getting there another way. The airport someone flies from is remembered on their profile for next time; only members of their trips see it.
- **No flight search or prices in Jettison.** A pre-filled Google Flights link hands off. (Amadeus closed its self-service API in July 2026; Duffel charges per order and needs a booking flow we don't want yet.)
- **Airports** come from the OpenFlights database (Open Database License), kept as `lib/airports-data.json` and read on the server only. The "flying in from" picture is our own SVG, centred on the destination with true direction and squashed distance. It replaces the map-tile globe in the plan doc: it needs no tiles, and it can be tested.
- **Getting around is a decision per leg**, the same building block as a stay. An option says how (public transport, rental car, private driver, taxi or rideshare, on foot, something else), how many seats, and who drives. When a ride has fewer seats than people going, the plan says how many need another way; it doesn't refuse.
- **Members only**, on every trip visibility, like money.
- **No booking in Jettison.** Options are links to the host's or airline's own site.
- **Link previews are read on the server** (`plan.preview`): https only, public host names only, capped in size and time. The picture is copied into our own storage, so people's browsers never call the other site and the image policy stays closed. Sites that refuse automated readers give nothing, and typing the details always works.
- **Updates arrive every 2.5 seconds, not over a socket.** The Plan tab asks `/api/plan/[tripId]` while it's visible and applies the viewer's own changes at once. A live Convex subscription needs the sign-in token in browser code and can't run in the local test harness; it's a follow-up once that's worth it.
- **Planning writes go through one Server Action** (`planAction`), which passes the arguments to Convex as they are. Convex validates the shape and decides whether the caller may. This is a departure from one typed wrapper per write, chosen to keep eleven small writes from tripling in code.
- **Motion** uses the `motion` library for springs, layout moves and the lock-in moment. People who ask their device for less motion get fades. Everyday motion is under 400 ms; the lock-in moment is under 2 seconds and any tap ends it.

## Consequences

- Other people's answers show within a few seconds, not instantly.
- The suggested pick is a hint, not a vote: planners can lock anything.
- Deleting an account removes the person's answers and opt-outs; options they added stay for the group, unnamed.
