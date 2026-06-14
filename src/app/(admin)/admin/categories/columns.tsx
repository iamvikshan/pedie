'use client'

import type { ColumnDef } from '@tanstack/react-table'
import type { CategoryRow } from '@app-types/ui/admin'
import { useRouter } from 'next/navigation'

import { Button } from '@components/ui/button'
import { createSelectColumn } from '@/components/admin/tableUtils'

const CategoryActionsCell = ({ category }: { category: CategoryRow }) => {
  const router = useRouter()
  return (
    <div className='flex gap-2'>
      <Button
        href={`/admin/categories/${category.id}`}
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
          if (confirm('Delete this category?')) {
            try {
              const response = await fetch(
                `/api/admin/categories/${category.id}`,
                {
                  method: 'DELETE',
                }
              )
              if (response.ok) {
                router.refresh()
              } else {
                alert('Failed to delete category')
              }
            } catch (error) {
              console.error('Delete category failed:', error)
              alert('Network error deleting category')
            }
          }
        }}
      >
        Delete
      </Button>
    </div>
  )
}

export const categoryColumns: ColumnDef<CategoryRow, unknown>[] = [
  createSelectColumn<CategoryRow>(),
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
    accessorKey: 'sort_order',
    header: 'Sort Order',
    cell: ({ row }) => row.getValue('sort_order') ?? '—',
  },
  {
    id: 'actions',
    header: '',
    cell: ({ row }) => <CategoryActionsCell category={row.original} />,
    enableSorting: false,
  },
]
