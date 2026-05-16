import type { CardPricing } from '@lib/pricing/cardPricing'
import { calculateDeposit, formatKes, getCardPricing } from '@lib/pricing'

interface CardVariantProps {
  variant?: 'card'
  pricing: CardPricing
  className?: string
}

interface DetailVariantProps {
  variant: 'detail'
  priceKes: number
  originalPriceKes: number | null
  isPreorder: boolean
  className?: string
}

type PriceDisplayProps = CardVariantProps | DetailVariantProps

export function PriceDisplay(props: PriceDisplayProps) {
  if (props.variant === 'detail') {
    return <DetailVariant {...props} />
  }
  return <CardVariant {...props} />
}

function CardVariant({ pricing, className = '' }: CardVariantProps) {
  // NORMAL PRICE STATE
  if (!pricing.isSale) {
    return (
      <div className={`flex flex-col ${className}`}>
        {/* We use text-ink (dark slate) instead of primary green to make it look premium and grounded */}
        <span className='text-lg font-extrabold tracking-tight text-ink'>
          {formatKes(pricing.effectivePrice)}
        </span>
      </div>
    )
  }

  // SALE STATE
  return (
    <div className={`flex flex-col gap-0.5 ${className}`}>
      <div className='flex items-center gap-2'>
        {/* The sale price is massive and uses the warning/error color (usually red/orange) */}
        <span className='text-lg font-extrabold tracking-tight text-error'>
          {formatKes(pricing.effectivePrice)}
        </span>
        {/* We moved away from the blurred glass pill to a sharp, highly visible solid pill */}
        <span className='flex h-5 items-center rounded bg-error/10 px-1.5 text-[10px] font-bold text-error'>
          -{pricing.discountPct}%
        </span>
      </div>
      {/* Original price is muted and cleanly crossed out */}
      <span className='text-xs font-medium text-ink-muted line-through decoration-ink-muted/50'>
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
  const pricing = getCardPricing({
    price_kes: originalPriceKes ?? priceKes,
    sale_price_kes:
      originalPriceKes != null && originalPriceKes !== priceKes
        ? priceKes
        : null,
  })
  const deposit = calculateDeposit(priceKes)

  return (
    // Replaced standard border with a heavily frosted, premium container
    <div
      className={`rounded-2xl border border-border/50 bg-surface/50 p-5 shadow-sm backdrop-blur-sm ${className}`}
    >
      <div className='flex flex-col gap-1'>
        <span className='text-xs font-bold uppercase tracking-widest text-ink-muted'>
          {pricing.isSale ? 'Limited Time Offer' : 'Current Price'}
        </span>

        <div className='flex items-end gap-3'>
          <span
            className={`text-4xl font-extrabold tracking-tight ${pricing.isSale ? 'text-error' : 'text-ink'}`}
          >
            {formatKes(priceKes)}
          </span>
          {pricing.isSale && originalPriceKes != null && (
            <div className='flex flex-col pb-1'>
              <span className='text-sm font-medium text-ink-muted line-through decoration-ink-muted/50'>
                {formatKes(originalPriceKes)}
              </span>
              <span className='text-sm font-bold text-error'>
                Save {pricing.discountPct}%
              </span>
            </div>
          )}
        </div>
      </div>

      {isPreorder && (
        // The Preorder box now matches the overall Pedie 2.0 aesthetic
        <div className='mt-5 flex items-start gap-4 rounded-xl border border-primary/20 bg-primary/5 p-4'>
          <div className='flex flex-col gap-1'>
            <p className='text-sm text-ink'>
              <span className='font-bold'>Preorder Deposit:</span>{' '}
              <span className='text-lg font-extrabold text-primary tracking-tight'>
                {formatKes(deposit)}
              </span>
            </p>
            <p className='text-xs font-medium text-ink-muted'>
              Pay the remaining balance upon delivery
            </p>
          </div>
        </div>
      )}
    </div>
  )
}
