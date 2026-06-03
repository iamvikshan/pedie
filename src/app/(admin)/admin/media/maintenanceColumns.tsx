'use client'

import { useState } from 'react'
import type { ColumnDef } from '@tanstack/react-table'
import { Checkbox } from '@/components/ui/inputs/checkbox'
import { type R2AssetMetadata } from '@/lib/utils/r2-edge'

const formatSize = (bytes: number): string => {
  if (bytes === 0) return '0 Bytes'
  const k = 1024
  const sizes = ['Bytes', 'KB', 'MB', 'GB']
  const i = Math.floor(Math.log(bytes) / Math.log(k))
  return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i]
}

const formatDate = (dateStr: string): string => {
  const date = new Date(dateStr)
  if (Number.isNaN(date.getTime())) return dateStr
  return date.toLocaleDateString(undefined, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })
}

interface ActionsCellProps {
  assetKey: string
  onDelete: (key: string) => Promise<void>
}

function ActionsCell({ assetKey, onDelete }: ActionsCellProps) {
  const [isDeleting, setIsDeleting] = useState(false)

  const handleDelete = async () => {
    if (!confirm('Are you sure you want to delete this orphaned asset?')) return
    setIsDeleting(true)
    try {
      await onDelete(assetKey)
    } catch (err: unknown) {
      const message =
        err instanceof Error ? err.message : 'Failed to delete asset'
      alert(message)
    } finally {
      setIsDeleting(false)
    }
  }

  return (
    <div className='text-right'>
      <button
        onClick={handleDelete}
        disabled={isDeleting}
        className='text-xs text-error hover:text-error-hover font-medium disabled:opacity-50 transition-colors'
      >
        {isDeleting ? 'Deleting...' : 'Delete'}
      </button>
    </div>
  )
}

export const getMaintenanceColumns = (
  onDelete: (key: string) => Promise<void>
): ColumnDef<R2AssetMetadata>[] => [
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
    accessorKey: 'key',
    header: 'Path / Key',
    cell: ({ row }) => {
      return (
        <span className='font-mono text-xs text-ink break-all'>
          {row.original.key}
        </span>
      )
    },
  },
  {
    accessorKey: 'size',
    header: 'Size',
    cell: ({ row }) => {
      return (
        <span className='text-xs text-ink-muted'>
          {formatSize(row.original.size)}
        </span>
      )
    },
  },
  {
    accessorKey: 'lastModified',
    header: 'Last Modified',
    cell: ({ row }) => {
      return (
        <span className='text-xs text-ink-muted'>
          {formatDate(row.original.lastModified)}
        </span>
      )
    },
  },
  {
    id: 'actions',
    header: () => <div className='text-right'>Actions</div>,
    cell: ({ row }) => (
      <ActionsCell assetKey={row.original.key} onDelete={onDelete} />
    ),
  },
]
