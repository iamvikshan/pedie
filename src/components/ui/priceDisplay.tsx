import { calculateDeposit, formatKes } from '@/lib/pricing'

interface CardVariantProps {
  variant?: 'card'
  effectivePriceKes: number
  originalPriceKes?: number
  discountPct?: number
  isSale: boolean
  className?: string
}

interface DetailVariantProps {
  variant: 'detail'
  effectivePriceKes: number
  originalPriceKes: number
  discountPct: number
  isSale: boolean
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

function CardVariant({
  effectivePriceKes,
  originalPriceKes,
  discountPct,
  isSale,
  className = '',
}: CardVariantProps) {
  if (!isSale) {
    return (
      <div className={`flex flex-col ${className}`}>
        <span className='text-lg font-extrabold tracking-tight text-ink'>
          {formatKes(effectivePriceKes)}
        </span>
      </div>
    )
  }

  return (
    <div className={`flex flex-col gap-0.5 ${className}`}>
      <div className='flex items-center gap-2'>
        <span className='text-lg font-extrabold tracking-tight text-error'>
          {formatKes(effectivePriceKes)}
        </span>
        <span className='flex h-5 items-center rounded bg-error/10 px-1.5 text-[10px] font-bold text-error'>
          -{discountPct}%
        </span>
      </div>
      <span className='text-xs font-medium text-ink-muted line-through decoration-ink-muted/50'>
        {originalPriceKes ? formatKes(originalPriceKes) : ''}
      </span>
    </div>
  )
}

function DetailVariant({
  effectivePriceKes,
  originalPriceKes,
  discountPct,
  isSale,
  isPreorder,
  className = '',
}: DetailVariantProps) {
  const deposit = calculateDeposit(effectivePriceKes)

  return (
    <div
      className={`rounded-2xl border border-border/50 bg-surface/50 p-5 shadow-sm backdrop-blur-sm ${className}`}
    >
      <div className='flex flex-col gap-1'>
        <span className='text-xs font-bold uppercase tracking-widest text-ink-muted'>
          {isSale ? 'Limited Time Offer' : 'Current Price'}
        </span>

        <div className='flex items-end gap-3'>
          <span
            className={`text-4xl font-extrabold tracking-tight ${isSale ? 'text-error' : 'text-ink'}`}
          >
            {formatKes(effectivePriceKes)}
          </span>
          {isSale && (
            <div className='flex flex-col pb-1'>
              <span className='text-sm font-medium text-ink-muted line-through decoration-ink-muted/50'>
                {formatKes(originalPriceKes)}
              </span>
              <span className='text-sm font-bold text-error'>
                Save {discountPct}%
              </span>
            </div>
          )}
        </div>
      </div>

      {isPreorder && (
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
