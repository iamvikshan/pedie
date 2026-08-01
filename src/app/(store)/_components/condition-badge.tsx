import {
  IconCircleCheck,
  IconCrown,
  IconDiamond,
  IconSparkles,
  IconThumbUp,
  IconTool,
} from "@tabler/icons-react"

const iconMap = {
  new: IconSparkles,
  premium: IconCrown,
  excellent: IconDiamond,
  good: IconThumbUp,
  acceptable: IconCircleCheck,
  for_parts: IconTool,
} as const

const styleMap = {
  new: "text-badge-new",
  premium: "text-badge-premium",
  excellent: "text-badge-excellent",
  good: "text-badge-good",
  acceptable: "text-badge-acceptable",
  for_parts: "text-badge-for-parts",
} as const

type ConditionBadgeProps = {
  condition: string
  /**
   * - `default`: inline icon + sr-only label, no background.
   * - `circle`: padded glass circle (same as `wrapper='glass'`), kept for
   *   backwards compatibility with the overlay usage in cards.
   */
  variant?: "default" | "circle" | "badge"
  wrapper?: "default" | "glass"
  className?: string
}

export function ConditionBadge({
  condition: rawCondition,
  variant = "default",
  wrapper,
  className = "",
}: ConditionBadgeProps) {
  const condition = rawCondition.toLowerCase()
  const Icon =
    (iconMap as Record<string, typeof IconCircleCheck>)[condition] ??
    IconCircleCheck
  const colorClass =
    (styleMap as Record<string, string>)[condition] ?? "text-badge-good"

  const label =
    condition === "for_parts"
      ? "For Parts"
      : condition.charAt(0).toUpperCase() + condition.slice(1)

  // `circle` variant implies a glass wrapper. Explicit `wrapper` overrides
  // when you want (e.g.) a glass wrapper around the default inline icon.
  const effectiveWrapper = wrapper ?? (variant === "circle" ? "glass" : "none")

  if (effectiveWrapper === "glass") {
    const padding = variant === "circle" ? "p-1.5" : "px-2 py-1"
    return (
      <span
        title={label}
        className={`glass rounded-full ${padding} inline-flex items-center ${colorClass} ${className}`}
      >
        <Icon className='w-5 h-5' aria-hidden='true' />
        <span className='sr-only'>{label}</span>
      </span>
    )
  }

  return (
    <span
      title={label}
      className={`inline-flex items-center ${colorClass} ${className}`}
    >
      <Icon className='w-5 h-5' aria-hidden='true' />
      <span className='sr-only'>{label}</span>
    </span>
  )
}
