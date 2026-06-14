'use client'

import type { ColumnDef } from '@tanstack/react-table'
import type { BrandRow } from '@data/admin'
import { useRouter } from 'next/navigation'
import { Button } from '@components/ui/button'
import { createSelectColumn } from '@/components/admin/tableUtils'

const BrandActionsCell = ({ brand }: { brand: BrandRow }) => {
  const router = useRouter()
  return (
    <div className='flex gap-2'>
      <Button
        href={`/admin/brands/${brand.id}`}
        variant='ghost'
        className='text-sm text-primary hover:underline'
      >
        Edit
      </Button>
      <Button
        type='button'
        variant='ghost'
        className='text-sm text-error hover:underline'
        onClick={async () => {
          if (confirm('Delete this brand?')) {
            try {
              const response = await fetch(`/api/admin/brands/${brand.id}`, {
                method: 'DELETE',
              })
              if (response.ok) {
                router.refresh()
              } else {
                alert('Failed to delete brand')
              }
            } catch (error) {
              console.error('Delete brand failed:', error)
              alert('Network error deleting brand')
            }
          }
        }}
      >
        Delete
      </Button>
    </div>
  )
}

export const brandColumns: ColumnDef<BrandRow, unknown>[] = [
  createSelectColumn<BrandRow>(),
  {
    accessorKey: 'name',
    header: 'Name',
    cell: ({ row }) => (
      <span className='font-medium'>{row.getValue('name')}</span>
    ),
  },
  {
    accessorKey: 'slug',
    header: 'Slug',
    cell: ({ row }) => (
      <span className='font-mono text-xs text-ink-muted'>
        {row.getValue('slug')}
      </span>
    ),
  },
  {
    accessorKey: 'website',
    header: 'Website',
    cell: ({ row }) => {
      const val = row.getValue('website') as string | null
      const isSafe =
        val && (val.startsWith('http://') || val.startsWith('https://'))
      return val ? (
        isSafe ? (
          <a
            href={val}
            target='_blank'
            rel='noreferrer'
            className='text-primary hover:underline truncate max-w-xs block'
          >
            {val}
          </a>
        ) : (
          <span className='truncate max-w-xs block text-ink-muted'>{val}</span>
        )
      ) : (
        '—'
      )
    },
  },
  {
    accessorKey: 'sort_order',
    header: 'Sort Order',
    cell: ({ row }) => row.getValue('sort_order') ?? '—',
  },
  {
    id: 'actions',
    header: '',
    cell: ({ row }) => <BrandActionsCell brand={row.original} />,
    enableSorting: false,
  },
]
