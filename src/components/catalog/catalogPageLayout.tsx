'use client'

import { useState, useEffect, useRef, useCallback } from 'react'
import { TbFilter, TbLoader2 } from 'react-icons/tb'
import { Button } from '@components/ui/button'
import { GlassDrawer } from '@components/ui/glassDrawer'
import { CatalogGrid } from '@components/catalog/catalogGrid'
import { fetchMoreListingsAction } from '@lib/actions/listings'

import type { Listing } from '@app-types/product'
import type { ListingFilters, SortOption } from '@app-types/ui/filters'
import { useFilterStore } from '@/store/filterStore'

function dedupeListings(listings: Listing[]) {
  const seen = new Set<string>()
  const uniqueListings: Listing[] = []

  for (const listing of listings) {
    if (seen.has(listing.id)) continue
    seen.add(listing.id)
    uniqueListings.push(listing)
  }

  return uniqueListings
}

type CatalogPageLayoutProps = {
  categorySlug: string | null
  currentFilters: ListingFilters
  currentSort: SortOption
  initialListings: Listing[]
  resultsCount: number
  sidebar: React.ReactNode
  activeFilters: React.ReactNode
  sortDropdown: React.ReactNode
  pagination: React.ReactNode
}

export function CatalogPageLayout({
  categorySlug,
  currentFilters,
  currentSort,
  initialListings,
  resultsCount,
  sidebar,
  activeFilters,
  sortDropdown,
  pagination,
}: CatalogPageLayoutProps) {
  const [isFiltersOpen, setIsFiltersOpen] = useState(false)

  const isFiltering = useFilterStore(s => s.isFiltering)
  // 1. Track previous props to sync state without useEffect
  const [prevInitialListings, setPrevInitialListings] =
    useState(initialListings)

  const [listings, setListings] = useState<Listing[]>(() =>
    dedupeListings(initialListings)
  )
  const [isInfinite, setIsInfinite] = useState(false)
  const [page, setPage] = useState(1)
  const [loading, setLoading] = useState(false)

  const observerRef = useRef<HTMLDivElement>(null)

  // 2. DERIVED STATE: No effect needed, just calculate it on the fly
  const hasMore = listings.length < resultsCount

  // 3. RENDER PHASE UPDATE: Safely updates state synchronously before the browser paints
  if (initialListings !== prevInitialListings) {
    setPrevInitialListings(initialListings)
    setListings(dedupeListings(initialListings))
    setPage(1)
    setIsInfinite(false)
    setLoading(false)
  }

  const loadMore = useCallback(async () => {
    if (loading || !hasMore) return
    setLoading(true)
    try {
      const nextPage = page + 1
      const res = await fetchMoreListingsAction(
        categorySlug,
        currentFilters,
        currentSort,
        nextPage
      )
      if (res.data && res.data.length > 0) {
        // Use the functional state update pattern to avoid dependency issues
        setListings(prev => dedupeListings([...prev, ...res.data]))
        setPage(nextPage)
      }
    } catch (error) {
      console.error('Failed to load more listings:', error)
    } finally {
      setLoading(false)
    }
  }, [categorySlug, currentFilters, currentSort, page, loading, hasMore])

  // 4. INTERSECTION OBSERVER: Safely decoupled from React state syncs
  useEffect(() => {
    if (!isInfinite || !hasMore || loading) return

    const observer = new IntersectionObserver(
      entries => {
        const entry = entries[0]
        if (entry?.isIntersecting) {
          loadMore()
        }
      },
      { threshold: 0.1, rootMargin: '150px' }
    )

    const currentSentinel = observerRef.current
    if (currentSentinel) {
      observer.observe(currentSentinel)
    }

    return () => {
      if (currentSentinel) {
        observer.unobserve(currentSentinel)
      }
    }
  }, [isInfinite, hasMore, loading, loadMore])

  return (
    <>
      <div className='mb-6 flex flex-col justify-between gap-4 border-b border-border/50 pb-4 xl:flex-row xl:items-start'>
        <div className='flex flex-1 flex-col gap-4 md:flex-row md:items-center'>
          <div className='flex shrink-0 items-center gap-4'>
            <Button
              type='button'
              variant='secondary'
              size='sm'
              onClick={() => {
                setIsFiltersOpen(true)
              }}
              className='flex items-center gap-2 px-4 shadow-sm'
              aria-label='Open filters'
            >
              <TbFilter className='h-4 w-4' />
              <span>Filters</span>
            </Button>

            <h2 className='select-none whitespace-nowrap text-sm font-semibold text-ink-muted'>
              {resultsCount} {resultsCount === 1 ? 'Result' : 'Results'}
            </h2>
          </div>
          <div className='flex-1'>{activeFilters}</div>
        </div>
        <div className='flex shrink-0 md:justify-end'>{sortDropdown}</div>
      </div>

      {/* 2. Full-Width Product Grid */}
      <div className='relative w-full min-h-[400px]'>
        {/* The Grid Wrapper with Transition */}
        <div
          className={`transition-all duration-300 ease-out ${
            isFiltering
              ? 'opacity-50 pointer-events-none blur-[2px] scale-[0.99]'
              : 'opacity-100 scale-100'
          }`}
        >
          <CatalogGrid items={listings} />
        </div>

        {/* The Centered Floating Spinner Overlay */}
        {isFiltering && (
          <div className='absolute inset-0 z-10 flex items-start justify-center pt-[20vh] pointer-events-none'>
            <div className='flex h-16 w-16 items-center justify-center rounded-2xl bg-surface/80 glass shadow-2xl animate-in fade-in zoom-in duration-200'>
              <TbLoader2 className='h-8 w-8 animate-spin text-primary' />
            </div>
          </div>
        )}

        {!isInfinite && pagination && (
          <div className='mt-10 flex flex-col items-center gap-4 md:mt-16'>
            <div className='w-full flex justify-center'>{pagination}</div>
            <button
              type='button'
              onClick={() => {
                setIsInfinite(true)
                loadMore()
              }}
              className='mt-2 text-xs font-medium text-ink-muted/70 transition-colors hover:text-ink hover:underline focus-visible:outline-none'
            >
              View all results
            </button>
          </div>
        )}

        {isInfinite && hasMore && (
          <div
            ref={observerRef}
            className='flex w-full items-center justify-center py-10 text-ink-muted'
          >
            <TbLoader2 className='h-6 w-6 animate-spin text-primary' />
          </div>
        )}
      </div>

      <GlassDrawer
        isOpen={isFiltersOpen}
        onClose={() => {
          setIsFiltersOpen(false)
        }}
        side='left'
        header={
          <h3 className='font-heading text-xl font-black text-ink'>Filters</h3>
        }
      >
        <div className='pb-10'>{sidebar}</div>
      </GlassDrawer>
    </>
  )
}
