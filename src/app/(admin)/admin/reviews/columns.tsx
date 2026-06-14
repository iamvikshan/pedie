'use client'

import type { ColumnDef } from '@tanstack/react-table'
import type { ReviewRow } from '@app-types/ui/admin'
import { formatUserName } from '@lib/utils/user'
import { Button } from '@components/ui/button'
import { useRouter } from 'next/navigation'
import { useToastStore } from '@/store/toastStore'
import { createSelectColumn } from '@/components/admin/tableUtils'

function renderStars(rating: number): string {
  const clamped = Math.max(0, Math.min(5, Math.round(rating)))
  return '★'.repeat(clamped) + '☆'.repeat(5 - clamped)
}

const ReviewActionsCell = ({ review }: { review: ReviewRow }) => {
  const router = useRouter()
  const addToast = useToastStore(s => s.addToast)

  const handleDelete = async () => {
    if (!confirm('Delete this review?')) return
    try {
      const res = await fetch(`/api/admin/reviews?id=${review.id}`, {
        method: 'DELETE',
      })
      if (res.ok) {
        addToast({
          title: 'Success',
          description: 'Review deleted successfully.',
          type: 'success',
        })
        router.refresh()
      } else {
        const data = await res.json().catch(() => ({}))
        addToast({
          title: 'Error',
          description: data.error ?? 'Failed to delete review.',
          type: 'error',
        })
      }
    } catch (err) {
      addToast({
        title: 'Error',
        description:
          err instanceof Error ? err.message : 'Network error deleting review.',
        type: 'error',
      })
    }
  }

  return (
    <Button
      type='button'
      variant='ghost'
      className='text-sm text-error hover:underline'
      onClick={handleDelete}
    >
      Delete
    </Button>
  )
}

export const reviewColumns: ColumnDef<ReviewRow, unknown>[] = [
  createSelectColumn<ReviewRow>(),
  {
    id: 'product',
    header: 'Product',
    cell: ({ row }) => {
      const product = row.original.product
      return product
        ? `${product.brand?.name ?? ''} ${product.name}`.trim() || '—'
        : '—'
    },
  },
  {
    id: 'user',
    header: 'User',
    cell: ({ row }) => {
      const profile = row.original.profile
      if (!profile) return '—'
      return formatUserName(profile.first_name, profile.last_name, '—')
    },
  },
  {
    accessorKey: 'rating',
    header: 'Rating',
    cell: ({ row }) => (
      <span className='font-mono text-warning'>
        {renderStars(row.getValue('rating'))}
      </span>
    ),
  },
  {
    accessorKey: 'title',
    header: 'Title',
    cell: ({ row }) => (row.getValue('title') as string) ?? '—',
  },
  {
    accessorKey: 'comment',
    header: 'Comment',
    cell: ({ row }) => (
      <p className='max-w-md truncate text-xs text-ink-muted'>
        {row.getValue('comment') || '—'}
      </p>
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
    cell: ({ row }) => <ReviewActionsCell review={row.original} />,
    enableSorting: false,
  },
]
