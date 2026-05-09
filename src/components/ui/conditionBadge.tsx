import type { ConditionGrade } from '@app-types/product'
import {
  TbCircleCheck,
  TbCrown,
  TbDiamond,
  TbSparkles,
  TbThumbUp,
  TbTool,
} from 'react-icons/tb'

/** Icon-only condition badge with tooltip. */
export const CONDITION_ICONS = {
  new: 'TbSparkles',
  premium: 'TbCrown',
  excellent: 'TbDiamond',
  good: 'TbThumbUp',
  acceptable: 'TbCircleCheck',
  for_parts: 'TbTool',
} as const

const iconMap = {
  new: TbSparkles,
  premium: TbCrown,
  excellent: TbDiamond,
  good: TbThumbUp,
  acceptable: TbCircleCheck,
  for_parts: TbTool,
} as const

const styleMap: Record<ConditionGrade, string> = {
  new: 'text-pedie-badge-new',
  premium: 'text-pedie-badge-premium',
  excellent: 'text-pedie-badge-excellent',
  good: 'text-pedie-badge-good',
  acceptable: 'text-pedie-badge-acceptable',
  for_parts: 'text-pedie-badge-for-parts',
}

export const CONDITION_BADGE_VARIANTS = ['default', 'circle'] as const

interface ConditionBadgeProps {
  condition: ConditionGrade
  /**
   * - `default`: inline icon + sr-only label, no background.
   * - `circle`: padded glass circle (same as `wrapper='glass'`), kept for
   *   backwards compatibility with the overlay usage in cards.
   */
  variant?: 'default' | 'circle'
  /**
   * Optional wrapper style. `glass` applies a translucent padded rounded
   * background -- use this when the badge sits overlaid on an image.
   * Defaults to `none` for the inline variant.
   */
  wrapper?: 'glass' | 'none'
  className?: string
}

export function ConditionBadge({
  condition,
  variant = 'default',
  wrapper,
  className = '',
}: ConditionBadgeProps) {
  const Icon = iconMap[condition] ?? TbCircleCheck
  const label =
    condition === 'for_parts'
      ? 'For Parts'
      : condition.charAt(0).toUpperCase() + condition.slice(1)

  const colorClass = styleMap[condition] ?? 'text-pedie-text-muted'

  // `circle` variant implies a glass wrapper. Explicit `wrapper` overrides
  // when you want (e.g.) a glass wrapper around the default inline icon.
  const effectiveWrapper = wrapper ?? (variant === 'circle' ? 'glass' : 'none')

  if (effectiveWrapper === 'glass') {
    const padding = variant === 'circle' ? 'p-1.5' : 'px-2 py-1'
    return (
      <span
        title={label}
        className={`glass backdrop-blur-sm rounded-full ${padding} inline-flex items-center ${colorClass} ${className}`}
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
