import { TRIP_VIBES } from "@/convex/lib/text";

/** Explore's filters live in the address, so a view can be shared. */

export const WHEN = [
  { value: "30", label: "Next 30 days" },
  { value: "90", label: "Next 3 months" },
  { value: "180", label: "Next 6 months" },
] as const;

export const SIZES = [
  { value: "small", label: "Up to 4 people" },
  { value: "medium", label: "5 to 8 people" },
  { value: "large", label: "9 or more" },
] as const;

export type ExploreFilters = {
  vibe: string | null;
  when: (typeof WHEN)[number]["value"] | null;
  size: (typeof SIZES)[number]["value"] | null;
};

type Params = Record<string, string | string[] | undefined>;

/** Anything that isn't on the lists is no filter. */
export function readExploreFilters(params: Params): ExploreFilters {
  return {
    vibe: TRIP_VIBES.find((vibe) => vibe === params.vibe) ?? null,
    when: WHEN.find(({ value }) => value === params.when)?.value ?? null,
    size: SIZES.find(({ value }) => value === params.size)?.value ?? null,
  };
}

/** The days a trip has to overlap, as yyyy-mm-dd. */
export function exploreDates(
  when: ExploreFilters["when"],
  today: string,
): { from?: string; to?: string } {
  if (when === null) return {};
  const to = new Date(`${today}T00:00:00Z`);
  to.setUTCDate(to.getUTCDate() + Number(when));
  return { from: today, to: to.toISOString().slice(0, 10) };
}

/** The address of Explore with these filters and view. */
export function exploreHref(filters: ExploreFilters, view: "list" | "map"): string {
  const query = new URLSearchParams();
  for (const [key, value] of Object.entries(filters)) if (value) query.set(key, value);
  if (view === "map") query.set("view", "map");
  const text = query.toString();
  return text ? `/explore?${text}` : "/explore";
}
