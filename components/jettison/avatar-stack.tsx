import type { Member } from "@/lib/jettison-data"
import { cn } from "@/lib/utils"

type Props = {
  members: Member[]
  max?: number
  size?: "sm" | "md" | "lg"
  className?: string
}

const sizeClasses: Record<NonNullable<Props["size"]>, string> = {
  sm: "h-7 w-7 text-[10px]",
  md: "h-9 w-9 text-xs",
  lg: "h-11 w-11 text-sm",
}

export function AvatarStack({ members, max = 4, size = "md", className }: Props) {
  const shown = members.slice(0, max)
  const overflow = members.length - shown.length
  const dim = sizeClasses[size]

  return (
    <div className={cn("flex items-center", className)}>
      <ul className="flex -space-x-2">
        {shown.map((m) => (
          <li key={m.id}>
            <img
              src={m.avatar || "/placeholder.svg"}
              alt={m.name}
              className={cn(
                "rounded-full ring-2 ring-paper bg-card object-cover",
                dim,
              )}
            />
          </li>
        ))}
        {overflow > 0 ? (
          <li
            className={cn(
              "flex items-center justify-center rounded-full ring-2 ring-paper bg-ink text-paper font-medium",
              dim,
            )}
            aria-label={`${overflow} more members`}
          >
            +{overflow}
          </li>
        ) : null}
      </ul>
    </div>
  )
}
