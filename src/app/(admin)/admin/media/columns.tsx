'use client'

import type { ColumnDef } from '@tanstack/react-table'
import Image from 'next/image'
import { Badge } from '@/components/ui/badge'
import { getCdnUrl } from '@/lib/utils/asset'
import { RenameButton } from '@/components/admin/media/renameButton'
import { useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { deleteMediaAction } from '@/lib/actions/media'
import { createSelectColumn } from '@/components/admin/tableUtils'

const DeleteCellButton = ({ asset }: { asset: CatalogAsset }) => {
  const router = useRouter()
  const [isPending, startTransition] = useTransition()

  const handleDelete = () => {
    const consumersStr =
      asset.consumers && asset.consumers.length > 0
        ? `referenced by: ${asset.consumers.join(', ')}`
        : 'with no active references'
    const message = `Are you sure you want to delete this asset? This will decouple it globally. Currently ${consumersStr}.`
    if (!confirm(message)) return

    startTransition(async () => {
      try {
        const result = await deleteMediaAction(asset.image_path)
        if (result?.success) {
          router.refresh()
        }
      } catch (err: unknown) {
        const msg =
          err instanceof Error
            ? err.message
            : 'An error occurred during deletion'
        alert(msg)
      }
    })
  }

  return (
    <button
      onClick={handleDelete}
      disabled={isPending}
      className='text-[10px] text-error hover:text-error/80 font-medium transition-colors disabled:opacity-50'
    >
      {isPending ? 'Deleting...' : 'Delete'}
    </button>
  )
}

export interface CatalogAsset {
  image_path: string
  entity_type: string
  consumers: string[]
  consumer_count: number
}

export const mediaColumns: ColumnDef<CatalogAsset>[] = [
  createSelectColumn<CatalogAsset>(),
  {
    id: 'thumbnail',
    header: 'Image',
    cell: ({ row }) => {
      const asset = row.original
      const absoluteUrl = getCdnUrl(asset.image_path)
      const filename = asset.image_path.split('/').pop() || asset.image_path
      return (
        <a
          href={absoluteUrl}
          target='_blank'
          rel='noreferrer'
          className='relative block w-10 h-10 rounded-lg bg-surface-variant/30 border border-border/10 overflow-hidden hover:opacity-80 transition-opacity'
        >
          <Image
            src={absoluteUrl}
            alt={filename}
            fill
            sizes='40px'
            className='object-contain'
          />
        </a>
      )
    },
  },
  {
    id: 'filename',
    header: 'File Name',
    cell: ({ row }) => {
      const filename =
        row.original.image_path.split('/').pop() || row.original.image_path
      return (
        <span
          className='font-semibold text-xs text-ink truncate max-w-[180px] block'
          title={filename}
        >
          {filename}
        </span>
      )
    },
  },
  {
    accessorKey: 'image_path',
    header: 'Path',
    cell: ({ row }) => {
      return (
        <span
          className='font-mono text-[10px] text-ink-muted truncate max-w-[220px] block'
          title={row.original.image_path}
        >
          {row.original.image_path}
        </span>
      )
    },
  },
  {
    accessorKey: 'entity_type',
    header: 'Type',
    cell: ({ row }) => {
      const entityType = row.original.entity_type
      let variant: 'premium' | 'info' | 'default' | 'warning' = 'default'
      let label = 'Asset'

      if (entityType === 'product') {
        variant = 'premium'
        label = 'Product'
      } else if (entityType === 'listing') {
        variant = 'info'
        label = 'Listing'
      } else if (entityType === 'brand') {
        variant = 'default'
        label = 'Brand'
      } else if (entityType === 'category') {
        variant = 'warning'
        label = 'Category'
      } else if (entityType === 'external') {
        variant = 'warning'
        label = 'External'
      }

      return (
        <Badge
          variant={variant}
          size='sm'
          className='uppercase tracking-wider text-[9px]'
        >
          {label}
        </Badge>
      )
    },
  },
  {
    id: 'used_by',
    header: 'Used By',
    cell: ({ row }) => {
      const asset = row.original
      const count = asset.consumer_count
      const list = asset.consumers?.join(', ') || 'No references'
      return (
        <span className='text-xs font-medium text-ink-muted' title={list}>
          Used by {count} {count === 1 ? 'entity' : 'entities'}
        </span>
      )
    },
  },
  {
    id: 'actions',
    header: () => <div className='text-right'>Actions</div>,
    cell: ({ row }) => {
      const asset = row.original
      return (
        <div className='flex items-center justify-end gap-3'>
          <DeleteCellButton asset={asset} />
          <RenameButton
            oldKey={asset.image_path}
            entityType={asset.entity_type}
            identifier=''
          />
        </div>
      )
    },
  },
]
