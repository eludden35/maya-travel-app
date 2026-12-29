import type { ReactNode } from "react";

/**
 * Jettison's line glyphs, from the v0 design. All inherit `currentColor` and
 * are decorative: the control or text beside them carries the name.
 */
type IconProps = { className?: string };

function Glyph({
  className = "h-5 w-5",
  weight = 1.6,
  children,
}: IconProps & { weight?: number; children: ReactNode }) {
  return (
    <svg
      viewBox="0 0 24 24"
      aria-hidden="true"
      className={className}
      fill="none"
      stroke="currentColor"
      strokeWidth={weight}
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {children}
    </svg>
  );
}

export const HomeIcon = (p: IconProps) => (
  <Glyph {...p}>
    <path d="M3 11l9-7 9 7" />
    <path d="M5 10v10h14V10" />
  </Glyph>
);
export const TripsIcon = (p: IconProps) => (
  <Glyph {...p}>
    <rect x="3" y="6" width="18" height="14" rx="2" />
    <path d="M8 6V4h8v2M3 11h18" />
  </Glyph>
);
export const ProfileIcon = (p: IconProps) => (
  <Glyph {...p}>
    <circle cx="12" cy="8" r="4" />
    <path d="M4 21c1.5-4 5-6 8-6s6.5 2 8 6" />
  </Glyph>
);
export const PlusIcon = (p: IconProps) => (
  <Glyph weight={2} {...p}>
    <path d="M12 5v14M5 12h14" />
  </Glyph>
);
export const BackIcon = (p: IconProps) => (
  <Glyph weight={1.8} {...p}>
    <path d="M15 6l-6 6 6 6" />
  </Glyph>
);
export const ForwardIcon = (p: IconProps) => (
  <Glyph weight={1.8} {...p}>
    <path d="M9 6l6 6-6 6" />
  </Glyph>
);
export const DownIcon = (p: IconProps) => (
  <Glyph weight={2} {...p}>
    <path d="M6 9l6 6 6-6" />
  </Glyph>
);
export const ArrowIcon = (p: IconProps) => (
  <Glyph weight={2} {...p}>
    <path d="M5 12h14M13 6l6 6-6 6" />
  </Glyph>
);
export const CheckIcon = (p: IconProps) => (
  <Glyph weight={3} {...p}>
    <path d="M5 12l5 5L20 7" />
  </Glyph>
);
export const CloseIcon = (p: IconProps) => (
  <Glyph {...p}>
    <path d="M6 6l12 12M18 6L6 18" />
  </Glyph>
);
export const CardIcon = (p: IconProps) => (
  <Glyph {...p}>
    <rect x="3" y="6" width="18" height="13" rx="2" />
    <path d="M3 10h18M7 15h4" />
  </Glyph>
);
export const NoteIcon = (p: IconProps) => (
  <Glyph {...p}>
    <rect x="3" y="5" width="18" height="14" rx="1.5" />
    <path d="M7 10h10M7 14h6" />
  </Glyph>
);
export const ReceiptIcon = (p: IconProps) => (
  <Glyph {...p}>
    <path d="M6 3h12v18l-3-2-3 2-3-2-3 2z" />
    <path d="M9 8h6M9 12h6" />
  </Glyph>
);
export const PinIcon = (p: IconProps) => (
  <Glyph {...p}>
    <path d="M12 21s7-6.2 7-11.5A7 7 0 005 9.5C5 14.8 12 21 12 21z" />
    <circle cx="12" cy="9.5" r="2.5" />
  </Glyph>
);
export const ShieldIcon = (p: IconProps) => (
  <Glyph {...p}>
    <path d="M12 3l8 3v6c0 4.5-3.2 7.8-8 9-4.8-1.2-8-4.5-8-9V6z" />
    <path d="M9 12l2 2 4-4" />
  </Glyph>
);
export const LockIcon = (p: IconProps) => (
  <Glyph weight={1.8} {...p}>
    <rect x="5" y="11" width="14" height="9" rx="2" />
    <path d="M8 11V8a4 4 0 018 0v3" />
  </Glyph>
);
export const LinkOnlyIcon = (p: IconProps) => (
  <Glyph weight={1.8} {...p}>
    <path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z" />
    <path d="M3 3l18 18" />
  </Glyph>
);
export const GlobeIcon = (p: IconProps) => (
  <Glyph weight={1.8} {...p}>
    <circle cx="12" cy="12" r="9" />
    <path d="M3 12h18M12 3a14 14 0 010 18M12 3a14 14 0 000 18" />
  </Glyph>
);

export const PhotoIcon = (p: IconProps) => (
  <Glyph {...p}>
    <rect x="3.5" y="5" width="17" height="14" rx="2" />
    <circle cx="9" cy="10" r="1.6" />
    <path d="M4 17l5-4.5 3.5 3L16 12l4.5 4" />
  </Glyph>
);

export const SendIcon = (p: IconProps) => (
  <Glyph {...p}>
    <path d="M21 3L10 14M21 3l-7 18-4-7-7-4z" />
  </Glyph>
);

export const PeopleIcon = (p: IconProps) => (
  <Glyph {...p}>
    <circle cx="9" cy="9" r="3" />
    <path d="M3 19c1-3 3.5-4 6-4s5 1 6 4" />
    <circle cx="17" cy="8" r="2.5" />
    <path d="M15.5 14c2.5-.6 4.5.6 5.5 3" />
  </Glyph>
);

/** A small pennant: "I'd join". */
export const JoinIcon = (p: IconProps) => (
  <Glyph {...p}>
    <path d="M6 4v16" />
    <path d="M6 5h12l-3 3 3 3H6" fill="currentColor" />
  </Glyph>
);

/** A folded map corner: save for later. */
export const SaveIcon = (p: IconProps) => (
  <Glyph {...p}>
    <path d="M4 4h12l4 4v12H4z" />
    <path d="M16 4v4h4M8 12h8M8 16h5" />
  </Glyph>
);

/** A bursting sun. */
export const WowIcon = (p: IconProps) => (
  <Glyph {...p}>
    <circle cx="12" cy="12" r="3.5" />
    <path d="M12 3v2M12 19v2M3 12h2M19 12h2M5.5 5.5l1.4 1.4M17.1 17.1l1.4 1.4M5.5 18.5l1.4-1.4M17.1 6.9l1.4-1.4" />
  </Glyph>
);

export const CommentIcon = (p: IconProps) => (
  <Glyph {...p}>
    <path d="M4 5h16v11H8l-4 4z" />
  </Glyph>
);

export const MailIcon = (p: IconProps) => (
  <Glyph {...p}>
    <rect x="3" y="5" width="18" height="14" rx="2" />
    <path d="M3 7l9 6 9-6" />
  </Glyph>
);

/** The pennant: something happened. */
export const AlertsIcon = (p: IconProps) => (
  <Glyph {...p}>
    <path d="M5 3v18M5 4h12.5l-3 3.5 3 3.5H5" />
  </Glyph>
);

export const ExploreIcon = (p: IconProps) => (
  <Glyph {...p}>
    <circle cx="12" cy="12" r="9" />
    <path d="M15.5 8.5l-2 5-5 2 2-5z" />
  </Glyph>
);

export const SearchIcon = (p: IconProps) => (
  <Glyph {...p}>
    <circle cx="11" cy="11" r="7" />
    <path d="M20 20l-3.5-3.5" />
  </Glyph>
);
export const HeartIcon = (p: IconProps) => (
  <Glyph {...p}>
    <path d="M12 20s-7-4.4-7-10a4 4 0 017-2.6A4 4 0 0119 10c0 5.6-7 10-7 10z" />
  </Glyph>
);
export const BedIcon = (p: IconProps) => (
  <Glyph {...p}>
    <path d="M3 18v-8M3 14h18v4M21 14v-2a3 3 0 00-3-3h-7v5" />
    <circle cx="7" cy="11" r="1.6" />
  </Glyph>
);
export const PlaneIcon = (p: IconProps) => (
  <Glyph {...p}>
    <path d="M3 13l18-8-6 16-3-7-9-1z" />
    <path d="M12 14l4-4" />
  </Glyph>
);
export const CarIcon = (p: IconProps) => (
  <Glyph {...p}>
    <path d="M4 16v-3l2-5h12l2 5v3M4 16h16M4 16v2M20 16v2M4 13h16" />
    <circle cx="7.5" cy="16" r="1" />
    <circle cx="16.5" cy="16" r="1" />
  </Glyph>
);
export const TicketIcon = (p: IconProps) => (
  <Glyph {...p}>
    <path d="M4 8a2 2 0 012-2h12a2 2 0 012 2v2a2 2 0 000 4v2a2 2 0 01-2 2H6a2 2 0 01-2-2v-2a2 2 0 000-4z" />
    <path d="M14 6v12" strokeDasharray="2 2.5" />
  </Glyph>
);
export const OutLinkIcon = (p: IconProps) => (
  <Glyph {...p}>
    <path d="M14 5h5v5M19 5l-8 8M11 7H6a1 1 0 00-1 1v10a1 1 0 001 1h10a1 1 0 001-1v-5" />
  </Glyph>
);
