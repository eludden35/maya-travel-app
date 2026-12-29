import { AppShell } from "@/components/jettison/app-shell"
import { ExploreView } from "@/components/jettison/explore-view"
import { trips } from "@/lib/jettison-data"

// Explore — map-first with card-list toggle (§8 sketch 6).
// Public trips only. Money never appears here.
export default function ExplorePage() {
  const palmSprings = trips.find((t) => t.slug === "palm-springs-pool-house")!
  const bigSur = trips.find((t) => t.slug === "big-sur-road-trip")!
  const desert = trips.find((t) => t.slug === "desert-weekend-getaway")!

  return (
    <AppShell unreadCount={3} mobileExtras={null}>
      <ExploreView
        trips={[palmSprings, bigSur, desert]}
        pins={[
          {
            trip: palmSprings,
            top: "30%",
            left: "70%",
            card: { top: "12%", left: "55%" },
          },
          {
            trip: bigSur,
            top: "55%",
            left: "32%",
            card: { top: "40%", left: "44%" },
            stamp: { top: "55%", left: "78%" },
          },
          {
            trip: desert,
            top: "78%",
            left: "55%",
            card: { top: "70%", left: "60%" },
          },
        ]}
      />
    </AppShell>
  )
}
