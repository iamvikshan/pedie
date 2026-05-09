import type { CardPricing } from '@lib/pricing/cardPricing'
import { formatKes } from '@lib/pricing'

interface PriceDisplayProps {
  pricing: CardPricing
  /** 'card' = compact card footer; 'detail' = larger product detail page */
  variant?: 'card' | 'detail'
  className?: string
}

/**
 * Renders the effective price + (when on sale) a discount pill and
 * the strikethrough original price. Server component.
 */
export function PriceDisplay({
  pricing,
  variant = 'card',
  className = '',
}: PriceDisplayProps) {
  const priceClass =
    variant === 'detail' ? 'text-2xl font-bold' : 'text-base font-bold'

  if (!pricing.isSale) {
    return (
      <div className={`flex flex-col ${className}`}>
        <span className={`${priceClass} text-pedie-accent`}>
          {formatKes(pricing.effectivePrice)}
        </span>
      </div>
    )
  }

  return (
    <div className={`flex flex-col ${className}`}>
      <div className='flex items-baseline gap-2 flex-wrap'>
        <span className={`${priceClass} text-pedie-discount`}>
          {formatKes(pricing.effectivePrice)}
        </span>
        <span className='glass text-pedie-discount text-xs font-bold px-2 py-0.5 rounded-full backdrop-blur-sm'>
          -{pricing.discountPct}%
        </span>
      </div>
      <span className='text-sm text-pedie-text-muted line-through'>
        {formatKes(pricing.originalPrice)}
      </span>
    </div>
  )
}
