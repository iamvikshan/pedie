import { type ColumnDef } from '@tanstack/react-table'
import Image from 'next/image'
import type { AdminProductGridRow } from '@data/admin'
import { getCdnUrl } from '@/lib/utils/asset'
import { createSelectColumn } from '@/components/admin/tableUtils'

export const productColumns: ColumnDef<AdminProductGridRow>[] = [
  createSelectColumn<AdminProductGridRow>(),
  {
    accessorKey: 'name',
    header: 'PRODUCT',
    cell: ({ row }) => {
      return (
        <div className='flex items-center gap-3'>
          {row.original.image ? (
            <div className='relative h-8 w-8 rounded-md bg-surface-variant shrink-0 overflow-hidden'>
              <Image
                src={getCdnUrl(row.original.image)}
                alt={row.original.name ?? 'Product'}
                fill
                sizes='32px'
                className='object-cover'
                unoptimized
              />
            </div>
          ) : (
            <div className='h-8 w-8 rounded-md bg-surface-variant shrink-0' />
          )}
          <div className='flex flex-col'>
            <span className='text-sm font-medium text-ink'>
              {row.original.name}
            </span>
            <span className='text-xs text-ink-muted'>{row.original.slug}</span>
          </div>
        </div>
      )
    },
  },
  {
    accessorKey: 'brand_name',
    header: 'BRAND',
    cell: ({ row }) => (
      <span className='inline-flex items-center rounded-sm border border-border/60 bg-transparent px-1.5 py-0.5 text-[11px] text-ink-muted uppercase'>
        {row.original.brand_name ?? '—'}
      </span>
    ),
  },
  {
    id: 'price_range',
    header: 'PRICE RANGE',
    cell: ({ row }) => {
      const minPrice =
        row.original.min_price_kes?.toLocaleString('en-KE') ?? '—'
      const maxPrice =
        row.original.max_price_kes?.toLocaleString('en-KE') ?? '—'
      return (
        <span className='tabular-nums text-right text-sm text-ink block'>
          {minPrice} - {maxPrice} KES
        </span>
      )
    },
  },
  {
    accessorKey: 'active_listings',
    header: 'STOCK',
    cell: ({ row }) => (
      <span className='tabular-nums text-right text-sm font-medium text-ink block'>
        {row.original.active_listings ?? 0}
      </span>
    ),
  },
]
