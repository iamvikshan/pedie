'use client'

import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { useToastStore } from '@/store/toastStore'
import { formatKes } from '@/lib/pricing'
import { resolveItemImages } from '@/lib/utils/asset'
import { sanitizeUrl } from '@/lib/utils/url'
import type { ColumnDef } from '@tanstack/react-table'
import type { Tables } from '@app-types/database'
import type { DBListingPricing } from '@app-types/pricing'
import type { ConditionGrade } from '@app-types/product'

import { Checkbox } from '@components/ui/inputs/checkbox'
import { Badge } from '@components/ui/badge'
import { Input } from '@components/ui/inputs/input'
import { Button } from '@components/ui/button'
import { ConditionBadge } from '@components/ui/conditionBadge'
import { PriceDisplay } from '@components/ui/priceDisplay'

import { TbExternalLink, TbCheck, TbTrash, TbEdit } from 'react-icons/tb'
import {
  approveDraftAction,
  updateDraftColorAction,
  deleteListingAction,
} from '@/lib/actions/listings'

export type DatabaseListingRow = Tables<'listings'> & {
  product:
    | (Tables<'products'> & {
        brand: Tables<'brands'> | null
      })
    | null
}

// --- INTERACTIVE SUB-COMPONENTS ---

const TriageColorCell = ({
  initialColor,
  id,
}: {
  initialColor: string
  id: string
}) => {
  const [color, setColor] = useState(initialColor)
  const [isPending, startTransition] = useTransition()

  const handleBlur = () => {
    if (color !== initialColor) {
      startTransition(async () => {
        try {
          await updateDraftColorAction(id, color)
        } catch (error) {
          console.error(error)
          setColor(initialColor) // Revert on failure
        }
      })
    }
  }

  return (
    <Input
      size='sm'
      value={color}
      onChange={e => setColor(e.target.value)}
      onBlur={handleBlur}
      disabled={isPending}
      className={`w-32 bg-surface font-mono text-xs ${isPending ? 'opacity-50' : ''}`}
      placeholder='Blue : #123456'
    />
  )
}

const TriageActions = ({ id }: { id: string }) => {
  const [isPending, startTransition] = useTransition()
  const addToast = useToastStore(s => s.addToast)
  const router = useRouter()

  const handleApprove = () => {
    startTransition(async () => {
      try {
        await approveDraftAction(id)
        addToast({
          title: 'Listing Approved',
          description: 'Successfully committed listing to Catalog.',
          type: 'success',
        })
        router.refresh()
      } catch (err) {
        addToast({
          title: 'Approval Failed',
          description:
            err instanceof Error ? err.message : 'An error occurred.',
          type: 'error',
        })
      }
    })
  }

  const handleDelete = () => {
    if (
      window.confirm('Are you sure you want to discard this drafted listing?')
    ) {
      startTransition(async () => {
        try {
          await deleteListingAction(id)
          addToast({
            title: 'Listing Discarded',
            description: 'Successfully deleted draft listing.',
            type: 'success',
          })
          router.refresh()
        } catch (err) {
          addToast({
            title: 'Discard Failed',
            description:
              err instanceof Error ? err.message : 'An error occurred.',
            type: 'error',
          })
        }
      })
    }
  }

  return (
    <div className='flex items-center gap-1'>
      <Button
        variant='ghost'
        size='icon'
        title='Approve Draft'
        onClick={handleApprove}
        status={isPending ? 'loading' : 'idle'}
        className='text-success hover:bg-success/10 hover:text-success'
      >
        <TbCheck className='h-5 w-5' />
      </Button>
      <Button
        variant='ghost'
        size='icon'
        title='Discard Draft'
        onClick={handleDelete}
        status={isPending ? 'loading' : 'idle'}
        className='text-error hover:bg-error/10 hover:text-error'
      >
        <TbTrash className='h-5 w-5' />
      </Button>
    </div>
  )
}

const ActiveActions = ({ id }: { id: string }) => {
  const [isPending, startTransition] = useTransition()
  const addToast = useToastStore(s => s.addToast)
  const router = useRouter()

  const handleDelete = () => {
    if (
      window.confirm('Are you sure you want to delete this active listing?')
    ) {
      startTransition(async () => {
        try {
          await deleteListingAction(id)
          addToast({
            title: 'Listing Deleted',
            description: 'Successfully deleted active listing.',
            type: 'success',
          })
          router.refresh()
        } catch (err) {
          addToast({
            title: 'Deletion Failed',
            description:
              err instanceof Error ? err.message : 'An error occurred.',
            type: 'error',
          })
        }
      })
    }
  }

  return (
    <div className='flex items-center gap-1'>
      <Button
        variant='ghost'
        size='icon'
        href={`/admin/listings/${id}`}
        className='text-ink-muted hover:text-primary'
      >
        <TbEdit className='h-5 w-5' />
      </Button>
      <Button
        variant='ghost'
        size='icon'
        onClick={handleDelete}
        status={isPending ? 'loading' : 'idle'}
        className='text-ink-muted hover:bg-error/10 hover:text-error'
      >
        <TbTrash className='h-5 w-5' />
      </Button>
    </div>
  )
}

// ----------------------------------------------------------------------------
// VIEW A: THE TRIAGE INBOX (Drafts)
// ----------------------------------------------------------------------------
export const triageColumns: ColumnDef<DatabaseListingRow, unknown>[] = [
  {
    id: 'select',
    header: ({ table }) => (
      <Checkbox
        checked={table.getIsAllPageRowsSelected()}
        onChange={e =>
          table.toggleAllPageRowsSelected(
            (e.target as HTMLInputElement).checked
          )
        }
        aria-label='Select all'
      />
    ),
    cell: ({ row }) => (
      <Checkbox
        checked={row.getIsSelected()}
        onChange={e =>
          row.toggleSelected((e.target as HTMLInputElement).checked)
        }
        aria-label='Select row'
      />
    ),
    enableSorting: false,
  },
  {
    id: 'origin',
    header: 'Sourcing Origin',
    cell: ({ row }) => {
      const p = row.original.product
      const source = row.original.source || 'MANUAL'
      const url = row.original.source_url
      return (
        <div className='flex flex-col items-start gap-1'>
          <span className='font-medium text-ink'>
            {p ? `${p.brand?.name ?? ''} ${p.name}`.trim() : '--'}
          </span>
          <div className='flex items-center gap-2'>
            <Badge variant='info' size='sm'>
              {source}
            </Badge>
            {url && sanitizeUrl(url) && (
              <a
                href={sanitizeUrl(url)}
                target='_blank'
                rel='noreferrer'
                className='text-primary transition-colors hover:text-primary/80'
              >
                <TbExternalLink className='h-4 w-4' />
              </a>
            )}
          </div>
        </div>
      )
    },
  },
  {
    id: 'specs',
    header: 'Hardware Specs',
    cell: ({ row }) => (
      <div className='flex flex-col gap-0.5 text-xs text-ink-muted'>
        <span>{row.original.storage || 'N/A'} Storage</span>
        <span>
          {row.original.battery_health
            ? `${row.original.battery_health}% Battery`
            : 'N/A Battery'}
        </span>
        <div className='mt-1 flex items-center gap-1.5 text-ink'>
          <ConditionBadge
            condition={row.original.condition as ConditionGrade}
            variant='default'
          />
          <span className='font-medium capitalize'>
            {row.original.condition.replace('_', ' ')}
          </span>
        </div>
      </div>
    ),
  },
  {
    id: 'color',
    header: 'Color Dictionary',
    cell: ({ row }) => (
      <TriageColorCell
        initialColor={row.original.color || ''}
        id={row.original.id}
      />
    ),
  },
  {
    id: 'margin',
    header: 'Margin Verify',
    cell: ({ row }) => {
      // NOTE: We do not use <PriceDisplay> here because Margin is an internal
      // KPI metric calculation, not a customer-facing financial display.
      const cost = row.original.cost_kes || 0
      const price = row.original.price_kes || 0
      const margin = price > 0 ? ((price - cost) / price) * 100 : 0
      const isHealthy = margin >= 14.5

      return (
        <div className='flex flex-col items-start gap-1'>
          <div className='flex items-center gap-2 text-sm'>
            <span className='font-medium text-ink'>{formatKes(price)}</span>
            <span className='font-mono text-xs text-ink-muted line-through'>
              {formatKes(cost)}
            </span>
          </div>
          <Badge variant={isHealthy ? 'success' : 'warning'} size='sm'>
            {margin.toFixed(1)}% Margin
          </Badge>
        </div>
      )
    },
  },
  {
    id: 'actions',
    header: 'Triage',
    cell: ({ row }) => <TriageActions id={row.original.id} />,
    enableSorting: false,
  },
]

// ----------------------------------------------------------------------------
// VIEW B: ACTIVE INVENTORY (Live)
// ----------------------------------------------------------------------------
export const activeColumns: ColumnDef<DatabaseListingRow, unknown>[] = [
  {
    id: 'select',
    header: ({ table }) => (
      <Checkbox
        checked={table.getIsAllPageRowsSelected()}
        onChange={e =>
          table.toggleAllPageRowsSelected(
            (e.target as HTMLInputElement).checked
          )
        }
        aria-label='Select all'
      />
    ),
    cell: ({ row }) => (
      <Checkbox
        checked={row.getIsSelected()}
        onChange={e =>
          row.toggleSelected((e.target as HTMLInputElement).checked)
        }
        aria-label='Select row'
      />
    ),
    enableSorting: false,
  },
  {
    id: 'listing',
    header: 'Listing',
    cell: ({ row }) => {
      const p = row.original.product
      const sku = row.original.sku
      const imageUrl = resolveItemImages(row.original, p)[0]
      return (
        <div className='flex items-center gap-3'>
          <div className='h-10 w-10 shrink-0 overflow-hidden rounded-lg border border-border bg-surface-variant/50'>
            {imageUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={imageUrl}
                alt={sku ?? 'Listing image'}
                className='h-full w-full object-cover'
              />
            ) : (
              <div className='h-full w-full' />
            )}
          </div>
          <div className='flex flex-col'>
            <span className='font-medium text-ink'>
              {p ? `${p.brand?.name ?? ''} ${p.name}`.trim() : '--'}
            </span>
            <span className='font-mono text-xs text-ink-muted'>{sku}</span>
          </div>
        </div>
      )
    },
  },
  {
    id: 'variant',
    header: 'Variant',
    cell: ({ row }) => (
      <div className='flex flex-col gap-0.5 text-xs text-ink-muted'>
        <span>{row.original.color_family || 'N/A Color'}</span>
        <span>{row.original.storage || 'N/A Storage'}</span>
        <div className='mt-1 flex items-center gap-1.5 text-ink'>
          <ConditionBadge
            condition={row.original.condition as ConditionGrade}
            variant='default'
          />
          <span className='font-medium capitalize'>
            {row.original.condition.replace('_', ' ')}
          </span>
        </div>
      </div>
    ),
  },
  {
    id: 'pricing',
    header: 'Live Pricing',
    cell: ({ row }) => (
      <PriceDisplay
        variant='card'
        pricing={row.original as unknown as DBListingPricing}
        className='items-start'
      />
    ),
  },
  {
    id: 'actions',
    header: '',
    cell: ({ row }) => <ActiveActions id={row.original.id} />,
    enableSorting: false,
  },
]
