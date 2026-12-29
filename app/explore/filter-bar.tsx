"use client";

import { useRouter } from "next/navigation";
import { useTransition } from "react";

import { cx } from "@/lib/cx";
import { exploreHref, SIZES, WHEN, type ExploreFilters } from "@/lib/explore-filters";
import { TRIP_VIBES } from "@/lib/trip-fields";

/** Three filters that apply as they're picked. */
export function ExploreFilterBar({ filters, view }: { filters: ExploreFilters; view: "list" | "map" }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const pick = (patch: Partial<Record<keyof ExploreFilters, string>>) => {
    const next = { ...filters };
    for (const [key, value] of Object.entries(patch)) Object.assign(next, { [key]: value || null });
    start(() => router.replace(exploreHref(next, view), { scroll: false }));
  };
  return (
    <div role="group" aria-label="Filters" aria-busy={pending} className="grid grid-cols-3 gap-2">
      <Filter
        label="Vibe"
        any="All vibes"
        value={filters.vibe}
        options={TRIP_VIBES.map((vibe) => ({ value: vibe, label: vibe }))}
        onPick={(vibe) => pick({ vibe })}
      />
      <Filter label="Dates" any="Anytime" value={filters.when} options={WHEN} onPick={(when) => pick({ when })} />
      <Filter label="Group size" any="Any size" value={filters.size} options={SIZES} onPick={(size) => pick({ size })} />
    </div>
  );
}

function Filter({
  label,
  any,
  value,
  options,
  onPick,
}: {
  label: string;
  any: string;
  value: string | null;
  options: readonly { value: string; label: string }[];
  onPick: (value: string) => void;
}) {
  return (
    <label
      className={cx(
        "flex min-w-0 flex-col rounded-md border border-dashed px-3 pt-2 text-xs text-secondary focus-within:outline-2 focus-within:outline-ember",
        value ? "border-ember bg-ember-soft/50" : "border-stamp bg-paper hover:border-ember",
      )}
    >
      {label}
      <select
        value={value ?? ""}
        onChange={(event) => onPick(event.target.value)}
        className="-mx-1 h-9 min-w-0 cursor-pointer bg-transparent text-sm text-ink outline-none"
      >
        <option value="">{any}</option>
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
    </label>
  );
}
