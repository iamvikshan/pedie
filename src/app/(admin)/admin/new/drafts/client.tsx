'use client'

import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { useSourcingStore } from '@/store/sourcingStore'
import { commitStagedListingsAction } from '@lib/actions/sourcing'
import { Button } from '@components/ui/button'
import { Badge } from '@components/ui/badge'
import { formatKes } from '@lib/pricing'
import { sanitizeUrl } from '@lib/utils/url'
import {
  TbArrowLeft,
  TbDeviceFloppy,
  TbExternalLink,
  TbTrash,
  TbSearch,
  TbAlertTriangle,
} from 'react-icons/tb'

function getExpectedMargin(source: string): number {
  const src = source.toLowerCase()
  if (src === 'jiji' || src === 'manual') {
    const markup = 1.075
    return ((markup - 1) / markup) * 100 // ~6.98%
  }
  const markup = 1.15
  return ((markup - 1) / markup) * 100 // ~13.04%
}

export default function StagingDashboardClient() {
  const router = useRouter()
  const [isPending, startTransition] = useTransition()
  const [error, setError] = useState<string | null>(null)

  const { stagedListings, removeListing, clearStaging } = useSourcingStore()

  const handleCommit = () => {
    if (stagedListings.length === 0) return
    setError(null)

    startTransition(async () => {
      try {
        const result = await commitStagedListingsAction(stagedListings)
        if (result.success) {
          clearStaging()
          router.push('/admin/listings?view=triage')
          router.refresh()
        } else {
          setError(
            result.error ?? 'Failed to commit staged listings to database.'
          )
        }
      } catch (err) {
        setError(
          err instanceof Error
            ? err.message
            : 'Failed to commit staged listings to database.'
        )
      }
    })
  }

  const handleDiscardAll = () => {
    const confirmDiscard = window.confirm(
      'Are you sure you want to discard all pending items in staging?'
    )
    if (confirmDiscard) {
      clearStaging()
      router.push('/admin/listings')
      router.refresh()
    }
  }

  // --- STATE A: EMPTY STAGING WORKSPACE ---
  if (stagedListings.length === 0) {
    return (
      <div className='pedie-container flex flex-col items-center justify-center py-20 text-center space-y-6'>
        <div className='flex h-16 w-16 items-center justify-center rounded-full bg-primary/10'>
          <TbSearch className='h-8 w-8 text-primary' />
        </div>
        <div className='space-y-2'>
          <h2 className='font-heading text-2xl font-semibold text-ink'>
            Staging Workspace is Empty
          </h2>
          <p className='text-sm text-ink-muted max-w-md mx-auto leading-relaxed'>
            No imported inventory listings are currently pending in your staging
            environment. Return to the Listings workspace to deploy an
            autonomous scraper hunt.
          </p>
        </div>
        <Button
          variant='premium'
          onClick={() => {
            router.push('/admin/listings')
          }}
        >
          Return to Listings
        </Button>
      </div>
    )
  }

  // --- STATE B: POPULATED STAGING WORKSPACE ---
  return (
    <div className='pedie-container space-y-6 py-8'>
      <div className='flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between'>
        <div className='flex items-center gap-4'>
          <Button
            variant='ghost'
            size='icon'
            onClick={() => {
              router.push('/admin/listings')
            }}
            className='text-ink-muted hover:text-ink'
            aria-label='Return to listings'
          >
            <TbArrowLeft className='h-5 w-5' />
          </Button>
          <div>
            <h2 className='font-heading text-2xl font-semibold text-ink'>
              Staging Area
            </h2>
            <div className='flex items-center gap-2 mt-0.5'>
              <Badge variant='info'>
                {stagedListings.length.toString()} Pending
              </Badge>
              <p className='text-xs text-ink-muted'>
                Review, validate, and commit crawled targets to production
                drafts.
              </p>
            </div>
          </div>
        </div>
        <div className='flex items-center gap-3'>
          <Button
            variant='secondary'
            onClick={handleDiscardAll}
            disabled={isPending}
          >
            Discard All
          </Button>
          <Button
            variant='premium'
            onClick={handleCommit}
            status={isPending ? 'loading' : 'idle'}
            loadingText='Committing...'
            className='gap-2'
          >
            <TbDeviceFloppy className='h-4 w-4' />
            Commit to Database
          </Button>
        </div>
      </div>

      {error && (
        <div className='rounded-2xl border border-error/20 bg-error/10 p-4 text-sm text-error flex items-start gap-3 max-w-3xl'>
          <TbAlertTriangle className='h-5 w-5 shrink-0 mt-0.5' />
          <div>
            <h4 className='font-bold'>Database Commit Failed</h4>
            <p className='text-xs mt-1 text-error/90'>{error}</p>
          </div>
        </div>
      )}

      <div className='grid gap-4 md:grid-cols-2 xl:grid-cols-3'>
        {stagedListings.map(listing => {
          const margin =
            listing.retail_price > 0
              ? ((listing.retail_price - listing.landed_cost) /
                  listing.retail_price) *
                100
              : 0

          const sourceUrl = listing.source_url
            ? sanitizeUrl(listing.source_url)
            : null

          return (
            <div
              key={listing.id}
              className='bg-surface border border-border/50 flex flex-col gap-3 rounded-3xl p-5 shadow-sm'
            >
              <div className='flex items-start justify-between'>
                <div className='flex flex-col pr-4'>
                  <span
                    className='font-medium text-ink line-clamp-2 leading-tight'
                    title={listing.title}
                  >
                    {listing.title}
                  </span>
                  <div className='mt-1 flex items-center gap-2'>
                    <span className='text-xs font-semibold uppercase tracking-wider text-primary'>
                      {listing.source}
                    </span>
                    {sourceUrl && (
                      <a
                        href={sourceUrl}
                        target='_blank'
                        rel='noreferrer'
                        title='View original listing'
                        className='text-ink-muted transition-colors hover:text-primary'
                      >
                        <TbExternalLink className='h-3.5 w-3.5' />
                      </a>
                    )}
                  </div>
                </div>
                <Button
                  variant='ghost'
                  size='icon'
                  onClick={() => {
                    removeListing(listing.id)
                  }}
                  className='-mt-1 -mr-1 shrink-0 text-ink-muted hover:bg-error-bg hover:text-error'
                  aria-label='Remove listing from staging'
                >
                  <TbTrash className='h-4 w-4' />
                </Button>
              </div>

              <div className='mt-2 grid grid-cols-2 gap-2 text-sm'>
                <div className='flex flex-col rounded-xl bg-surface-variant/50 p-2.5'>
                  <span className='text-[10px] font-bold uppercase text-ink-muted'>
                    Variant
                  </span>
                  <span className='font-medium text-ink capitalize'>
                    {listing.color_family ?? listing.color ?? 'No Color'} /{' '}
                    {listing.storage ?? '?'}
                  </span>
                </div>
                <div className='flex flex-col rounded-xl bg-surface-variant/50 p-2.5'>
                  <span className='text-[10px] font-bold uppercase text-ink-muted'>
                    Condition
                  </span>
                  <span className='font-medium text-ink capitalize'>
                    {listing.condition}
                  </span>
                </div>
              </div>

              {/* Pricing Breakdown & Margin Indicator */}
              <div className='mt-2 flex flex-col gap-3 border-t border-border/50 pt-4'>
                <div className='flex items-end justify-between'>
                  <div className='flex flex-col gap-1'>
                    <span className='text-[10px] font-bold uppercase text-ink-muted'>
                      Source
                    </span>
                    <span className='font-mono text-xs font-medium text-ink-muted'>
                      ${listing.price_usd.toFixed(2)}
                    </span>
                  </div>
                  <div className='flex flex-col items-end gap-1'>
                    <span className='text-[10px] font-bold uppercase text-ink-muted'>
                      Landed Cost
                    </span>
                    <span className='font-mono text-xs text-ink-muted line-through'>
                      {formatKes(listing.landed_cost)}
                    </span>
                  </div>
                </div>

                <div className='flex items-center justify-between rounded-xl bg-surface-variant/30 p-2.5'>
                  <div className='flex flex-col'>
                    <span className='text-[10px] font-bold uppercase text-ink-muted'>
                      Effective Price
                    </span>
                    <span className='font-mono font-bold text-ink'>
                      {formatKes(listing.retail_price)}
                    </span>
                  </div>
                  <Badge
                    variant={
                      margin >= getExpectedMargin(listing.source) - 0.5
                        ? 'success'
                        : 'warning'
                    }
                    size='sm'
                  >
                    {margin.toFixed(1)}% Margin
                  </Badge>
                </div>
              </div>
            </div>
          )
        })}
      </div>
    </div>
  )
}
