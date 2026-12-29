import Form from "next/form";

import { SearchIcon } from "@/components/jettison/icons";

/** Goes to /search. A plain form, so it works before hydration too. */
export function SearchBox({ initial = "" }: { initial?: string }) {
  return (
    <Form action="/search" role="search" className="relative w-full">
      <SearchIcon className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-secondary" />
      <input
        type="search"
        name="q"
        aria-label="Search trips, places, people"
        placeholder="Search trips, places, people"
        defaultValue={initial}
        maxLength={100}
        enterKeyHint="search"
        className="h-11 w-full rounded-full border border-hairline bg-card pr-4 pl-10 text-ink placeholder:text-secondary focus-visible:outline-2 focus-visible:outline-ember"
      />
    </Form>
  );
}
