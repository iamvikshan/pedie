import { formatKes } from '@lib/pricing'

interface PreorderBadgeProps {
  isPreorder: boolean
  depositAmount: number
}

export function PreorderBadge({
  isPreorder,
  depositAmount,
}: PreorderBadgeProps) {
  if (!isPreorder) {
    return null
  }

  return (
    <div className='rounded-md bg-primary/10 border border-primary/30 px-4 py-3'>
      <span className='text-sm font-medium text-primary'>
        Preorder — Deposit: {formatKes(depositAmount)}
      </span>
    </div>
  )
}
