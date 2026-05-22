import { calculateDeposit, formatKes, getDisplayPricing } from '@/lib/pricing'
import {
  CardVariantProps,
  DetailVariantProps,
  PriceDisplayProps,
} from '@app-types/pricing'
import { TbFlame } from 'react-icons/tb'

// --- Style & Label Helpers ---

function getSemanticStyles(badgeType: string | null) {
  switch (badgeType) {
    case 'flash_sale':
    case 'deal':
      // Type A: Urgent Pedie Discount (Red)
      return { text: 'text-error', bg: 'bg-error-bg' }
    case 'savings':
      // Type B: Market Comparison (Green / Success)
      // Using theme colors from the design system
      return {
        text: 'text-success',
        bg: 'bg-success-bg',
      }
    default:
      // Standard Pricing
      return { text: 'text-ink', bg: 'bg-transparent' }
  }
}

function getDetailLabel(badgeType: string | null) {
  switch (badgeType) {
    case 'flash_sale':
      return 'Flash Sale'
    case 'deal':
      return 'Limited Time Offer'
    case 'savings':
      return 'Unbeatable Value'
    default:
      return 'Current Price'
  }
}

// --- Main Component ---

export function PriceDisplay(props: PriceDisplayProps) {
  if (props.variant === 'detail') {
    return <DetailVariant {...props} />
  }
  return <CardVariant {...props} />
}

// --- Variants ---

function CardVariant({ pricing, className = '' }: CardVariantProps) {
  const ui = getDisplayPricing(pricing)
  const styles = getSemanticStyles(ui.badgeType)
  const showBadge = ui.badgeText && ui.badgeType !== 'flash_sale'

  if (!ui.badgeText) {
    return (
      <div className={`flex flex-col ${className}`}>
        <span className='text-lg font-extrabold tracking-tight text-ink font-mono'>
          {formatKes(ui.displayPrice)}
        </span>
      </div>
    )
  }

  return (
    <div className={`flex flex-col gap-0.5 ${className}`}>
      <div className='flex items-center gap-2'>
        <span
          className={`text-lg font-extrabold tracking-tight font-mono ${styles.text}`}
        >
          {formatKes(ui.displayPrice)}
        </span>
        {showBadge && (
          <span
            className={`flex h-5 items-center rounded px-1.5 text-[10px] font-bold ${styles.text} ${styles.bg}`}
          >
            {ui.badgeText}
          </span>
        )}
      </div>
      <span className='text-xs font-medium text-ink-muted line-through decoration-ink-muted/50 font-mono'>
        {ui.strikethroughPrice ? formatKes(ui.strikethroughPrice) : ''}
      </span>
    </div>
  )
}

function DetailVariant({
  pricing,
  isPreorder,
  className = '',
}: DetailVariantProps) {
  const ui = getDisplayPricing(pricing)
  const styles = getSemanticStyles(ui.badgeType)
  const deposit = calculateDeposit(ui.displayPrice)
  const label = getDetailLabel(ui.badgeType)

  return (
    <div className={`rounded-2xl glass p-5 ${className}`}>
      <div className='flex flex-col gap-1'>
        <span className='text-xs font-bold uppercase tracking-widest text-ink-muted flex items-center gap-1.5'>
          {ui.badgeType === 'flash_sale' && (
            <TbFlame
              className='h-4 w-4 text-error shrink-0'
              aria-hidden='true'
            />
          )}
          {label}
        </span>

        <div className='flex items-end gap-3'>
          <span
            className={`text-4xl font-extrabold tracking-tight font-mono ${styles.text}`}
          >
            {formatKes(ui.displayPrice)}
          </span>

          {ui.badgeText && (
            <div className='flex flex-col pb-1'>
              <span className='text-sm font-medium text-ink-muted line-through decoration-ink-muted/50 font-mono'>
                {ui.strikethroughPrice ? formatKes(ui.strikethroughPrice) : ''}
              </span>
              <span className={`text-sm font-bold ${styles.text}`}>
                {ui.badgeType === 'savings'
                  ? `Save ${pricing.save_w_pedie_pct}% with Pedie`
                  : ui.badgeText}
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
              <span className='text-lg font-extrabold tracking-tight text-primary font-mono'>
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
