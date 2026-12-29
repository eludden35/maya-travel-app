import { cx } from "@/lib/cx";
import { pickFrom, stampLines } from "@/lib/trip-look";

/** Sky, sun, far hills, near hills. */
const SCENES = [
  ["#f4d9c8", "#d9531e", "#d8b48c", "#8a6b4a"],
  ["#c9d8df", "#faf7f2", "#8fa9b3", "#3d6280"],
  ["#ede1c8", "#c8862a", "#b7c0a0", "#3f7a4d"],
  ["#e6cfc0", "#faf7f2", "#b98a77", "#5a4f3f"],
  ["#dfe3d6", "#d9531e", "#a9b79b", "#4f6b56"],
] as const;

/**
 * A trip's cover: its photo, or a small landscape in the palette, picked from
 * the trip's id. Decorative.
 */
export function TripCover({
  tripId,
  src,
  wide = false,
  className,
}: {
  tripId: string;
  src: string | null;
  /** A panorama, for a banner. */
  wide?: boolean;
  className?: string;
}) {
  if (src) {
    return (
      // eslint-disable-next-line @next/next/no-img-element -- already sized on upload
      <img
        src={src}
        alt=""
        loading="lazy"
        className={cx("block h-full w-full object-cover", className)}
      />
    );
  }
  const [sky, sun, far, near] = SCENES[pickFrom(tripId, SCENES.length)]!;
  const left = pickFrom(`${tripId}x`, 2) === 0;
  if (wide) {
    return (
      <svg
        viewBox="0 0 600 120"
        preserveAspectRatio="xMidYMax slice"
        aria-hidden="true"
        className={cx("block h-full w-full", className)}
      >
        <rect width="600" height="120" fill={sky} />
        <circle cx={left ? 250 : 350} cy="62" r="20" fill={sun} opacity="0.85" />
        <path d="M0 82 Q90 48 190 74 T380 66 T600 72 V120 H0Z" fill={far} />
        <path d="M0 102 Q130 78 290 98 T600 90 V120 H0Z" fill={near} />
      </svg>
    );
  }
  return (
    <svg
      viewBox="0 0 160 120"
      preserveAspectRatio="xMidYMid slice"
      aria-hidden="true"
      className={cx("block h-full w-full", className)}
    >
      <rect width="160" height="120" fill={sky} />
      <circle cx={left ? 52 : 108} cy="50" r="15" fill={sun} opacity="0.85" />
      <path d="M0 78 Q30 54 62 72 T122 64 T160 74 V120 H0Z" fill={far} />
      <path d="M0 96 Q38 76 82 92 T160 86 V120 H0Z" fill={near} />
    </svg>
  );
}

/** The postage-stamp label on a cover. */
export function TripStamp({
  trip,
  className,
}: {
  trip: { name: string; destination: string | null; stamp: string | null };
  className?: string;
}) {
  return (
    <span
      aria-hidden="true"
      className={cx(
        "inline-flex flex-col rounded-sm bg-paper/95 px-2 py-1.5 text-center font-display text-[10px] leading-[1.05] tracking-wider text-ember-deep ring-1 ring-hairline",
        className,
      )}
    >
      {stampLines(trip).map((line) => (
        <span key={line}>{line}</span>
      ))}
    </span>
  );
}
