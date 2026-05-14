import type { CardPricing } from '@lib/pricing/cardPricing'
import { calculateDeposit, formatKes, getCardPricing } from '@lib/pricing'
import { Badge } from '@components/ui/badge'

interface CardVariantProps {
  variant?: 'card'
  /** Pre-computed pricing from getCardPricing(). */
  pricing: CardPricing
  className?: string
}

interface DetailVariantProps {
  variant: 'detail'
  /** Effective (possibly sale) price in KES. */
  priceKes: number
  /**
   * Original list price. Pass `null` (or the same value as `priceKes`) to hide
   * the strikethrough and discount pill.
   */
  originalPriceKes: number | null
  /** When true, shows the preorder deposit panel. */
  isPreorder: boolean
  className?: string
}

type PriceDisplayProps = CardVariantProps | DetailVariantProps

/**
 * Canonical price surface for product cards and the product detail page.
 *
 * - `variant='card'` (default): compact footer used inside <BaseCard>, takes
 *   a pre-computed {@link CardPricing}.
 * - `variant='detail'`: bordered panel for the product detail page, with an
 *   optional preorder deposit block. Accepts raw KES values.
 *
 * Server component.
 */
export function PriceDisplay(props: PriceDisplayProps) {
  if (props.variant === 'detail') {
    return <DetailVariant {...props} />
  }
  return <CardVariant {...props} />
}

function CardVariant({ pricing, className = '' }: CardVariantProps) {
  if (!pricing.isSale) {
    return (
      <div className={`flex flex-col ${className}`}>
        <span className='text-base font-bold text-primary'>
          {formatKes(pricing.effectivePrice)}
        </span>
      </div>
    )
  }
  return (
    <div className={`flex flex-col ${className}`}>
      <div className='flex items-baseline gap-2 flex-wrap'>
        <span className='text-base font-bold text-error'>
          {formatKes(pricing.effectivePrice)}
        </span>
        <span className='glass text-error text-xs font-bold px-2 py-0.5 rounded-full backdrop-blur-sm'>
          -{pricing.discountPct}%
        </span>
      </div>
      <span className='text-sm text-ink-muted line-through'>
        {formatKes(pricing.originalPrice)}
      </span>
    </div>
  )
}

function DetailVariant({
  priceKes,
  originalPriceKes,
  isPreorder,
  className = '',
}: DetailVariantProps) {
  // Feed the same math helper so sale detection stays identical to card.
  const pricing = getCardPricing({
    price_kes: originalPriceKes ?? priceKes,
    sale_price_kes:
      originalPriceKes != null && originalPriceKes !== priceKes
        ? priceKes
        : null,
  })
  const deposit = calculateDeposit(priceKes)

  return (
    <div
      className={`rounded-lg bg-surface-variant p-4 border border-border ${className}`}
    >
      <div className='flex items-baseline gap-3'>
        <span className='text-3xl font-bold text-primary'>
          {formatKes(priceKes)}
        </span>
        {pricing.isSale && originalPriceKes != null && (
          <>
            <span className='text-lg text-ink-muted line-through'>
              {formatKes(originalPriceKes)}
            </span>
            <Badge variant='discount' className='font-semibold'>
              -{pricing.discountPct}%
            </Badge>
          </>
        )}
      </div>

      {isPreorder && (
        <div className='mt-3 rounded-md bg-surface-sunken p-3 border border-border'>
          <p className='text-sm text-ink'>
            <span className='font-medium'>Preorder Deposit:</span>{' '}
            <span className='text-primary font-semibold'>
              {formatKes(deposit)}
            </span>
          </p>
          <p className='text-xs text-ink-muted mt-1'>
            Pay the remaining balance when your item arrives
          </p>
        </div>
      )}
    </div>
  )
}
