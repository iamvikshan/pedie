'use client'

import { useState, useTransition, useRef } from 'react'
import { useDebouncedCallback } from 'use-debounce'
import { searchEntitiesAction } from '@/lib/actions/media'
import { Input } from '@/components/ui/inputs/input'
import { TbSearch, TbTags, TbPackage, TbLoader2 } from 'react-icons/tb'

export interface SelectedEntity {
  type: 'product' | 'listing'
  identifier: string // slug for product, sku for listing
  label: string
}

interface SmartUploaderProps {
  onSelect: (entity: SelectedEntity | null) => void
  selectedEntity: SelectedEntity | null
}

interface ProductResult {
  id: string
  name: string
  slug: string
  image: string | null
}

interface ListingResult {
  id: string
  sku: string
  color_family: string | null
  images: string[] | null
  productName: string
}

export function SmartUploader({
  onSelect,
  selectedEntity,
}: SmartUploaderProps) {
  const [query, setQuery] = useState('')
  const [isPending, startTransition] = useTransition()
  const [results, setResults] = useState<{
    products: ProductResult[]
    listings: ListingResult[]
  }>({ products: [], listings: [] })
  const [isOpen, setIsOpen] = useState(false)
  const latestQueryRef = useRef('')

  const debouncedSearch = useDebouncedCallback((searchQuery: string) => {
    if (!searchQuery.trim() || searchQuery.trim().length < 2) {
      setResults({ products: [], listings: [] })
      return
    }

    startTransition(async () => {
      try {
        const res = await searchEntitiesAction(searchQuery)
        if (latestQueryRef.current !== searchQuery) return
        setResults(res)
        setIsOpen(true)
      } catch (err) {
        console.error('Search failed:', err)
      }
    })
  }, 300)

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = e.target.value
    setQuery(val)
    latestQueryRef.current = val
    debouncedSearch(val)
  }

  const handleSelect = (
    type: 'product' | 'listing',
    identifier: string,
    label: string
  ) => {
    onSelect({ type, identifier, label })
    setIsOpen(false)
    setQuery('')
  }

  const handleClear = () => {
    onSelect(null)
    setQuery('')
    setResults({ products: [], listings: [] })
  }

  const hasResults = results.products.length > 0 || results.listings.length > 0

  return (
    <div className='relative w-full space-y-2'>
      <label className='text-xs font-bold uppercase tracking-wider text-ink-muted'>
        Search Target Entity (Product or Listing SKU)
      </label>

      {selectedEntity ? (
        <div className='flex items-center justify-between rounded-2xl border border-primary/20 bg-primary/5 p-4 transition-all'>
          <div className='flex items-center gap-3'>
            <div className='flex h-8 w-8 items-center justify-center rounded-full bg-primary/10 text-primary'>
              {selectedEntity.type === 'product' ? (
                <TbPackage className='h-4 w-4' />
              ) : (
                <TbTags className='h-4 w-4' />
              )}
            </div>
            <div>
              <p className='text-xs font-bold text-ink-muted uppercase tracking-wider'>
                Selected {selectedEntity.type}
              </p>
              <p className='text-sm font-bold text-ink'>
                {selectedEntity.label}{' '}
                <span className='text-xs font-mono text-ink-muted'>
                  ({selectedEntity.identifier})
                </span>
              </p>
            </div>
          </div>
          <button
            type='button'
            onClick={handleClear}
            className='text-xs font-bold text-error hover:underline transition-all'
          >
            Change
          </button>
        </div>
      ) : (
        <div className='relative'>
          <div className='relative flex items-center'>
            <Input
              name='entitySearch'
              placeholder='Type to search products or listings (e.g. iphone, sku)...'
              value={query}
              onChange={handleInputChange}
              onFocus={() => setIsOpen(true)}
            />
            <div className='absolute right-4 text-ink-muted/50'>
              {isPending ? (
                <TbLoader2 className='h-5 w-5 animate-spin text-primary' />
              ) : (
                <TbSearch className='h-5 w-5' />
              )}
            </div>
          </div>

          {/* Autocomplete Dropdown list */}
          {isOpen && (query.trim().length >= 2 || hasResults) && (
            <>
              <div
                className='fixed inset-0 z-10'
                onClick={() => setIsOpen(false)}
              />
              <div className='absolute left-0 right-0 top-full z-20 mt-2 max-h-72 overflow-y-auto rounded-2xl border border-border bg-surface p-2 shadow-xl animate-in fade-in slide-in-from-top-2 duration-200'>
                {!hasResults && !isPending && (
                  <div className='p-4 text-center text-xs font-medium text-ink-muted'>
                    No matching products or listings found.
                  </div>
                )}

                {results.products.length > 0 && (
                  <div className='space-y-1 pb-2'>
                    <div className='px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-ink-muted/60'>
                      Products
                    </div>
                    {results.products.map(p => (
                      <button
                        key={p.id}
                        type='button'
                        onClick={() => handleSelect('product', p.slug, p.name)}
                        className='flex w-full items-center gap-3 rounded-xl px-3 py-2 text-left text-xs font-bold text-ink hover:bg-surface-variant transition-colors'
                      >
                        <TbPackage className='h-4 w-4 text-ink-muted' />
                        <span className='flex-1 truncate'>{p.name}</span>
                        <span className='text-[10px] font-mono text-ink-muted'>
                          {p.slug}
                        </span>
                      </button>
                    ))}
                  </div>
                )}

                {results.listings.length > 0 && (
                  <div className='space-y-1 pt-2 border-t border-border/40'>
                    <div className='px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-ink-muted/60'>
                      Listings
                    </div>
                    {results.listings.map(l => (
                      <button
                        key={l.id}
                        type='button'
                        onClick={() =>
                          handleSelect(
                            'listing',
                            l.sku,
                            `${l.productName} (${l.color_family || 'Default'})`
                          )
                        }
                        className='flex w-full items-center gap-3 rounded-xl px-3 py-2 text-left text-xs font-bold text-ink hover:bg-surface-variant transition-colors'
                      >
                        <TbTags className='h-4 w-4 text-ink-muted' />
                        <span className='flex-1 truncate'>
                          {l.sku}{' '}
                          <span className='text-[10px] font-normal text-ink-muted'>
                            - {l.productName}
                          </span>
                        </span>
                        {l.color_family && (
                          <span className='rounded-full bg-surface-variant px-2 py-0.5 text-[9px] font-bold text-ink-muted uppercase'>
                            {l.color_family}
                          </span>
                        )}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </>
          )}
        </div>
      )}
    </div>
  )
}
