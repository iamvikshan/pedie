'use client'

import { useTransition } from 'react'
import { useRouter } from 'next/navigation'
import Image from 'next/image'
import { CardShell } from '@/components/ui/cardShell'
import { Badge } from '@/components/ui/badge'
import { RenameButton } from './renameButton'
import { getCdnUrl } from '@/lib/utils/asset'
import { deleteMediaAction } from '@/lib/actions/media'

interface AssetCardProps {
  asset: {
    image_path: string
    entity_type: string
    consumers: string[]
    consumer_count: number
  }
}

export function AssetCard({ asset }: AssetCardProps) {
  const absoluteUrl = getCdnUrl(asset.image_path)
  const [isPending, startTransition] = useTransition()
  const router = useRouter()

  let badgeVariant: 'premium' | 'info' | 'default' | 'warning' = 'default'
  let badgeLabel = 'Asset'

  if (asset.entity_type === 'product') {
    badgeVariant = 'premium'
    badgeLabel = 'Product'
  } else if (asset.entity_type === 'listing') {
    badgeVariant = 'info'
    badgeLabel = 'Listing'
  } else if (asset.entity_type === 'brand') {
    badgeVariant = 'default'
    badgeLabel = 'Brand'
  } else if (asset.entity_type === 'category') {
    badgeVariant = 'warning'
    badgeLabel = 'Category'
  } else if (asset.entity_type === 'external') {
    badgeVariant = 'warning'
    badgeLabel = 'External'
  }

  // Extract filename from path
  const filename = asset.image_path.split('/').pop() || asset.image_path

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
    <CardShell className='p-4 flex flex-col h-full bg-surface border border-border/50 rounded-3xl transition-all duration-300'>
      {/* Image container */}
      <a
        href={absoluteUrl}
        target='_blank'
        rel='noreferrer'
        className='relative w-full aspect-square rounded-2xl bg-surface-variant/30 overflow-hidden flex items-center justify-center p-3 mb-3 hover:opacity-90 transition-opacity'
      >
        <Image
          src={absoluteUrl}
          alt={filename}
          fill
          sizes='(max-width: 640px) 50vw, (max-width: 768px) 33vw, 20vw'
          className='object-contain'
          loading='lazy'
        />
      </a>

      {/* Information Area (Footer) */}
      <div className='flex flex-col flex-grow min-w-0 space-y-2 justify-between'>
        <div className='space-y-1'>
          <div className='flex items-center justify-between gap-2'>
            <h4
              className='text-xs font-bold text-ink truncate'
              title={filename}
            >
              {filename}
            </h4>
            <Badge
              variant={badgeVariant}
              size='sm'
              className='uppercase tracking-wider text-[9px]'
            >
              {badgeLabel}
            </Badge>
          </div>
          <p
            className='text-[10px] font-mono text-ink-muted truncate'
            title={asset.image_path}
          >
            {asset.image_path}
          </p>
        </div>

        <div className='pt-2 border-t border-border/40 space-y-2'>
          <div
            className='text-[10px] text-ink-muted/80 truncate font-medium'
            title={asset.consumers?.join(', ') || 'No references'}
          >
            Used by {asset.consumer_count}{' '}
            {asset.consumer_count === 1 ? 'entity' : 'entities'}
          </div>
          <div className='flex items-center justify-between'>
            <button
              onClick={handleDelete}
              disabled={isPending}
              className='text-[10px] text-error hover:text-error/80 font-medium transition-colors disabled:opacity-50'
            >
              {isPending ? 'Deleting...' : 'Delete'}
            </button>
            <RenameButton
              oldKey={asset.image_path}
              entityType={asset.entity_type}
              identifier=''
            />
          </div>
        </div>
      </div>
    </CardShell>
  )
}
