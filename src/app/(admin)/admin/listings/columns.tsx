import { type ColumnDef } from '@tanstack/react-table'
import Image from 'next/image'
import type { ListingRow } from '@app-types/ui/admin'
import { resolveItemImages } from '@/lib/utils/asset'
import { createSelectColumn } from '@/components/admin/tableUtils'

export type { ListingRow }

function getResolvedListingImage(row: { original: ListingRow }): string {
  const images = resolveItemImages(
    {
      images: row.original.images,
      color_family: row.original.color_family,
      ...(row.original.sku ? { sku: row.original.sku } : {}),
    },
    {
      image: row.original.product_image,
      ...(row.original.product_slug ? { slug: row.original.product_slug } : {}),
    }
  )
  return images[0] ?? ''
}

export const triageListingColumns: ColumnDef<ListingRow>[] = [
  createSelectColumn<ListingRow>(),
  {
    accessorKey: 'product_name',
    header: 'LISTING',
    cell: ({ row }) => {
      const imageUrl = getResolvedListingImage(row)
      return (
        <div className='flex items-center gap-3'>
          {imageUrl ? (
            <div className='relative h-8 w-8 rounded-md bg-surface-variant shrink-0 overflow-hidden'>
              <Image
                src={imageUrl}
                alt={row.original.product_name ?? 'Listing'}
                fill
                sizes='32px'
                className='object-cover'
                unoptimized
              />
            </div>
          ) : (
            <div className='h-8 w-8 rounded-md bg-surface-variant shrink-0' />
          )}
          <div className='flex flex-col max-w-[240px]'>
            <span className='truncate text-sm font-medium text-ink'>
              {row.original.product_name}
            </span>
            <div className='flex items-center gap-1.5 mt-0.5'>
              <span className='text-xs text-ink-muted'>
                {row.original.storage ?? '—'}
              </span>
              <span className='text-[10px] text-border'>•</span>
              <span className='text-xs text-ink-muted'>
                {row.original.color ?? '—'}
              </span>
            </div>
          </div>
        </div>
      )
    },
  },
  {
    accessorKey: 'status',
    header: 'STATUS',
    cell: ({ row }) => {
      const isDraft = row.original.status === 'draft'
      return (
        <span className='inline-flex items-center gap-1.5 rounded-md border border-border/60 bg-surface px-2 py-0.5 text-xs font-medium text-ink-muted capitalize'>
          <div
            className={`size-1.5 rounded-full ${isDraft ? 'bg-amber-500' : 'bg-emerald-500'}`}
          />
          {row.original.status ?? '—'}
        </span>
      )
    },
  },
  {
    accessorKey: 'condition',
    header: 'CONDITION',
    cell: ({ row }) => (
      <span className='inline-flex items-center gap-1.5 rounded-md border border-border/60 bg-surface px-2 py-0.5 text-[11px] font-medium text-ink-muted uppercase'>
        {row.original.condition?.replaceAll('_', ' ') ?? '—'}
      </span>
    ),
  },
  {
    id: 'financials',
    header: 'COST / PRICE / MARGIN',
    cell: ({ row }) => {
      const price = row.original.price_kes ?? 0
      const cost = row.original.cost_kes ?? 0
      const margin =
        price > 0 ? (((price - cost) / price) * 100).toFixed(1) : '0.0'
      const isLowMargin = Number(margin) < 15

      return (
        <div className='flex flex-col tabular-nums text-right'>
          <span className='text-sm text-ink'>
            {price.toLocaleString('en-KE')} KES
          </span>
          <span className='text-[11px] text-ink-muted'>
            {cost.toLocaleString('en-KE')} Cost •{' '}
            <span
              className={isLowMargin ? 'text-destructive' : 'text-emerald-600'}
            >
              {margin}%
            </span>
          </span>
        </div>
      )
    },
  },
]

export const activeListingColumns: ColumnDef<ListingRow>[] = [
  createSelectColumn<ListingRow>(),
  {
    accessorKey: 'product_name',
    header: 'LISTING',
    cell: ({ row }) => {
      const imageUrl = getResolvedListingImage(row)
      return (
        <div className='flex items-center gap-3'>
          {imageUrl ? (
            <div className='relative h-8 w-8 rounded-md bg-surface-variant shrink-0 overflow-hidden'>
              <Image
                src={imageUrl}
                alt={row.original.product_name ?? 'Listing'}
                fill
                sizes='32px'
                className='object-cover'
                unoptimized
              />
            </div>
          ) : (
            <div className='h-8 w-8 rounded-md bg-surface-variant shrink-0' />
          )}
          <div className='flex flex-col max-w-[240px]'>
            <span className='truncate text-sm font-medium text-ink'>
              {row.original.product_name}
            </span>
            <div className='flex items-center gap-1.5 mt-0.5'>
              <span className='text-xs text-ink-muted'>
                {row.original.storage ?? '—'}
              </span>
              <span className='text-[10px] text-border'>•</span>
              <span className='text-xs text-ink-muted'>
                {row.original.color ?? '—'}
              </span>
            </div>
          </div>
        </div>
      )
    },
  },
  {
    accessorKey: 'status',
    header: 'STATUS',
    cell: ({ row }) => {
      const isActive = row.original.status === 'active'
      return (
        <span className='inline-flex items-center gap-1.5 rounded-md border border-border/60 bg-surface px-2 py-0.5 text-xs font-medium text-ink-muted capitalize'>
          <div
            className={`size-1.5 rounded-full ${isActive ? 'bg-emerald-500' : 'bg-amber-500'}`}
          />
          {row.original.status ?? '—'}
        </span>
      )
    },
  },
  {
    accessorKey: 'condition',
    header: 'CONDITION',
    cell: ({ row }) => (
      <span className='inline-flex items-center gap-1.5 rounded-md border border-border/60 bg-surface px-2 py-0.5 text-[11px] font-medium text-ink-muted uppercase'>
        {row.original.condition?.replaceAll('_', ' ') ?? '—'}
      </span>
    ),
  },
  {
    id: 'financials',
    header: 'COST / PRICE / MARGIN',
    cell: ({ row }) => {
      const price = row.original.price_kes ?? 0
      const cost = row.original.cost_kes ?? 0
      const margin =
        price > 0 ? (((price - cost) / price) * 100).toFixed(1) : '0.0'
      const isLowMargin = Number(margin) < 15

      return (
        <div className='flex flex-col tabular-nums text-right'>
          <span className='text-sm text-ink'>
            {price.toLocaleString('en-KE')} KES
          </span>
          <span className='text-[11px] text-ink-muted'>
            {cost.toLocaleString('en-KE')} Cost •{' '}
            <span
              className={isLowMargin ? 'text-destructive' : 'text-emerald-600'}
            >
              {margin}%
            </span>
          </span>
        </div>
      )
    },
  },
]
