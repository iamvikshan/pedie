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
    <div className='rounded-md bg-pedie-accent/10 border border-pedie-accent/30 px-4 py-3'>
      <span className='text-sm font-medium text-pedie-accent'>
        Preorder — Deposit: {formatKes(depositAmount)}
      </span>
    </div>
  )
}
