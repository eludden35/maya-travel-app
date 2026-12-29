import { cx } from "@/lib/cx";
import { pickFrom } from "@/lib/trip-look";

const SIZES = {
  xs: "h-7 w-7 text-xs",
  sm: "h-9 w-9 text-sm",
  md: "h-10 w-10 text-base",
  lg: "h-14 w-14 text-xl",
  xl: "h-20 w-20 text-3xl sm:h-24 sm:w-24 sm:text-4xl",
} as const;

const TONES = [
  "bg-ember-soft",
  "bg-map",
  "bg-map-water",
  "bg-map-land",
  "bg-card",
  "bg-stamp/60",
] as const;

/**
 * Someone's face: their photo, or their initial on a color picked from their
 * id, so it stays the same everywhere.
 * Decorative: their name is always beside it.
 */
export function Avatar({
  id,
  name,
  src,
  size = "md",
  className,
}: {
  id: string;
  name: string;
  src: string | null;
  size?: keyof typeof SIZES;
  className?: string;
}) {
  if (src) {
    return (
      // eslint-disable-next-line @next/next/no-img-element -- already sized on upload
      <img
        src={src}
        alt=""
        loading="lazy"
        className={cx("shrink-0 rounded-full bg-card object-cover", SIZES[size], className)}
      />
    );
  }
  return (
    <span
      aria-hidden="true"
      className={cx(
        "inline-flex shrink-0 items-center justify-center rounded-full font-display text-ink",
        SIZES[size],
        TONES[pickFrom(id, TONES.length)],
        className,
      )}
    >
      {Array.from(name.trim())[0]?.toUpperCase() ?? "?"}
    </span>
  );
}

export function AvatarStack({
  people,
  total,
  size = "xs",
}: {
  people: { id: string; name: string; src: string | null }[];
  /** Everyone, including those not shown. */
  total: number;
  size?: keyof typeof SIZES;
}) {
  const more = total - people.length;
  return (
    <span aria-hidden="true" className="flex -space-x-2">
      {people.map((person) => (
        <Avatar key={person.id} {...person} size={size} className="ring-2 ring-paper" />
      ))}
      {more > 0 ? (
        <span
          className={cx(
            "inline-flex items-center justify-center rounded-full bg-ink font-medium text-paper ring-2 ring-paper",
            SIZES[size],
          )}
        >
          +{more}
        </span>
      ) : null}
    </span>
  );
}
