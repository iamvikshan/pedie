'use client'

import type { ColumnDef } from '@tanstack/react-table'
import type { ProductRow } from '@app-types/ui/admin'
import { Checkbox } from '@/components/ui/inputs/checkbox'
import { Button } from '@components/ui/button'

export const productColumns: ColumnDef<ProductRow, unknown>[] = [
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
    accessorKey: 'brand',
    header: 'Brand',
    cell: ({ row }) => row.original.brand?.name ?? '—',
  },
  {
    accessorKey: 'name',
    header: 'Name',
  },
  {
    id: 'category',
    header: 'Category',
    cell: ({ row }) => {
      const category = row.original.category
      return category ? category.name : '—'
    },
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
      const product = row.original
      return (
        <div className='flex gap-2'>
          <Button
            href={`/admin/products/${product.id}`}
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
              if (confirm('Delete this product?')) {
                try {
                  const response = await fetch(
                    `/api/admin/products/${product.id}`,
                    {
                      method: 'DELETE',
                    }
                  )
                  if (response.ok) {
                    window.location.reload()
                  } else {
                    alert('Failed to delete product')
                  }
                } catch (error) {
                  console.error('Delete product failed:', error)
                  alert('Network error deleting product')
                }
              }
            }}
          >
            Delete
          </Button>
        </div>
      )
    },
    enableSorting: false,
  },
]
