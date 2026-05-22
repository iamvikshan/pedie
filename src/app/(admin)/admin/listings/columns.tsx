'use client'

import { formatKes } from '@/lib/pricing'
import type { ColumnDef } from '@tanstack/react-table'

interface ListingRow {
  id: string
  sku: string
  product_id: string
  product: { name: string; brand: { name: string; slug: string } | null } | null
  condition: string
  price_kes: number
  status: string
  created_at: string | null
  [key: string]: unknown
}

export const listingColumns: ColumnDef<ListingRow, unknown>[] = [
  {
    id: 'select',
    header: ({ table }) => (
      <input
        type='checkbox'
        checked={table.getIsAllPageRowsSelected()}
        onChange={e => table.toggleAllPageRowsSelected(e.target.checked)}
        aria-label='Select all'
      />
    ),
    cell: ({ row }) => (
      <input
        type='checkbox'
        checked={row.getIsSelected()}
        onChange={e => row.toggleSelected(e.target.checked)}
        aria-label='Select row'
      />
    ),
    enableSorting: false,
  },
  {
    accessorKey: 'sku',
    header: 'SKU',
    cell: ({ row }) => (
      <span className='font-mono text-sm'>{row.getValue('sku')}</span>
    ),
  },
  {
    id: 'product',
    header: 'Product',
    cell: ({ row }) => {
      const product = row.original.product
      return product
        ? `${product.brand?.name ?? ''} ${product.name}`.trim()
        : '--'
    },
  },
  {
    accessorKey: 'condition',
    header: 'Condition',
    cell: ({ row }) => {
      const condition = row.getValue('condition') as string
      const colors: Record<string, string> = {
        new: 'bg-badge-new/10 text-badge-new',
        premium: 'bg-badge-premium/10 text-badge-premium',
        excellent: 'bg-badge-excellent/10 text-badge-excellent',
        good: 'bg-badge-good/10 text-badge-good',
        acceptable: 'bg-badge-acceptable/10 text-badge-acceptable',
        for_parts: 'bg-badge-for-parts/10 text-badge-for-parts',
      }
      return (
        <span
          className={`inline-block rounded-full px-2 py-0.5 text-xs font-medium capitalize ${colors[condition] ?? ''}`}
        >
          {condition}
        </span>
      )
    },
  },
  {
    accessorKey: 'price_kes',
    header: 'Price',
    cell: ({ row }) => formatKes(row.getValue('price_kes') as number),
  },
  {
    accessorKey: 'status',
    header: 'Status',
    cell: ({ row }) => {
      const status = row.getValue('status') as string
      const colors: Record<string, string> = {
        active: 'bg-success-bg text-success',
        reserved: 'bg-warning-bg text-warning',
        sold: 'bg-error-bg text-error',
      }
      return (
        <span
          className={`inline-block rounded-full px-2 py-0.5 text-xs font-medium capitalize ${colors[status] ?? ''}`}
        >
          {status}
        </span>
      )
    },
  },
  {
    accessorKey: 'created_at',
    header: 'Created',
    cell: ({ row }) => {
      const date = row.getValue('created_at') as string | null
      return date
        ? new Date(date).toLocaleDateString('en-KE', {
            timeZone: 'Africa/Nairobi',
          })
        : '—'
    },
  },
  {
    id: 'actions',
    header: '',
    cell: ({ row }) => {
      const listing = row.original
      return (
        <div className='flex gap-2'>
          <a
            href={`/admin/listings/${listing.id}`}
            className='text-sm text-primary hover:underline'
          >
            Edit
          </a>
          <button
            type='button'
            className='text-sm text-error hover:underline'
            onClick={async () => {
              if (confirm('Delete this listing?')) {
                const response = await fetch(
                  `/api/admin/listings/${listing.id}`,
                  {
                    method: 'DELETE',
                  }
                )
                if (response.ok) {
                  window.location.reload()
                } else {
                  alert('Failed to delete listing')
                }
              }
            }}
          >
            Delete
          </button>
        </div>
      )
    },
    enableSorting: false,
  },
]
