// JTSN postmark — secondary mark used as decorative postmark only.
// Never used inline in body copy.
type Props = {
  className?: string
  size?: number
}

export function JtsnPostmark({ className, size = 64 }: Props) {
  return (
    <div
      className={className}
      aria-hidden="true"
      style={{ width: size, height: size }}
    >
      <svg
        viewBox="0 0 100 100"
        className="h-full w-full text-stamp"
        fill="none"
        stroke="currentColor"
      >
        <circle
          cx="50"
          cy="50"
          r="46"
          strokeDasharray="2 4"
          strokeWidth="1"
        />
        <circle
          cx="50"
          cy="50"
          r="36"
          strokeDasharray="2 4"
          strokeWidth="1"
        />
        <text
          x="50"
          y="46"
          textAnchor="middle"
          fontFamily="var(--font-fraunces, serif)"
          fontSize="14"
          fill="currentColor"
          stroke="none"
          letterSpacing="2"
        >
          JTSN
        </text>
        <text
          x="50"
          y="60"
          textAnchor="middle"
          fontFamily="var(--font-inter, sans-serif)"
          fontSize="6"
          fill="currentColor"
          stroke="none"
          letterSpacing="2"
        >
          PAR AVION
        </text>
      </svg>
    </div>
  )
}

export function PublicTripStamp({ className }: { className?: string }) {
  return (
    <div
      className={className}
      aria-label="Public trip — anyone can request to join"
    >
      <svg
        viewBox="0 0 100 100"
        className="h-full w-full text-stamp"
        fill="none"
        stroke="currentColor"
      >
        <circle
          cx="50"
          cy="50"
          r="46"
          strokeDasharray="2 3"
          strokeWidth="1"
        />
        <text
          x="50"
          y="44"
          textAnchor="middle"
          fontFamily="var(--font-inter, sans-serif)"
          fontSize="9"
          fontWeight="600"
          fill="currentColor"
          stroke="none"
          letterSpacing="2"
        >
          PUBLIC
        </text>
        <text
          x="50"
          y="58"
          textAnchor="middle"
          fontFamily="var(--font-inter, sans-serif)"
          fontSize="9"
          fontWeight="600"
          fill="currentColor"
          stroke="none"
          letterSpacing="2"
        >
          TRIP
        </text>
      </svg>
    </div>
  )
}
