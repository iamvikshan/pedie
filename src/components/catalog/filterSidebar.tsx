'use client'

import { useRouter, useSearchParams } from 'next/navigation'
import { Suspense, useTransition, useState, useEffect } from 'react'

import type { CatalogFilterSidebarProps } from '@app-types/ui/components'
import { updateFilterParams, COLOR_FAMILY_HEX_MAP } from '@lib/format/filters'
import { RangeSlider } from '@/components/ui/inputs/rangeSlider'
import { FilterSection } from '@components/catalog/filterSection'
import { FilterCheckbox } from '@/components/ui/inputs/filterCheckbox'
import { useFilterStore } from '@/store/filterStore'

function FilterSidebarInner({
  availableFilters,
  currentFilters,
  categorySlug,
}: CatalogFilterSidebarProps) {
  const router = useRouter()
  const searchParams = useSearchParams()

  const [isPending, startTransition] = useTransition()
  const setIsFiltering = useFilterStore(s => s.setIsFiltering)

  // Broadcast the transition state globally for the "Dim & Spin" grid
  useEffect(() => {
    setIsFiltering(isPending)
  }, [isPending, setIsFiltering])

  const [activeFilterId, setActiveFilterId] = useState<string | null>(null)

  const pushUpdate = (params: URLSearchParams) => {
    const basePath = categorySlug ? `/shop/${categorySlug}` : '/shop'
    startTransition(() => {
      router.push(`${basePath}?${params.toString()}`, { scroll: false })
    })
  }

  const handleCheckboxChange = (key: string, value: string) => {
    setActiveFilterId(`${key}-${value}`)

    const currentValues =
      (currentFilters[key as keyof typeof currentFilters] as string[]) || []
    const newValues = currentValues.includes(value)
      ? currentValues.filter(v => v !== value)
      : [...currentValues, value]

    const params = updateFilterParams(
      new URLSearchParams(searchParams.toString()),
      key,
      newValues
    )
    pushUpdate(params)
  }

  const handlePriceCommit = (value: [number, number]) => {
    let params = new URLSearchParams(searchParams.toString())
    params = updateFilterParams(
      params,
      'priceMin',
      value[0] > availableFilters.priceRange.min ? value[0] : null
    )
    params = updateFilterParams(
      params,
      'priceMax',
      value[1] < availableFilters.priceRange.max ? value[1] : null
    )
    pushUpdate(params)
  }

  return (
    <div className='w-full flex flex-col gap-8'>
      {/* Header */}
      <div className='flex items-center justify-between border-b border-border/50 pb-3'>
        <span className='text-xs font-bold text-ink-muted uppercase tracking-wider select-none'>
          Filter parameters
        </span>
        {Object.keys(currentFilters).length > 0 && (
          <button
            onClick={() => {
              pushUpdate(new URLSearchParams())
            }}
            className='text-xs text-primary hover:underline font-bold transition-all active:scale-95'
          >
            Clear all
          </button>
        )}
      </div>

      {/* 1. Category */}
      {availableFilters.categories.length > 0 && (
        <FilterSection title='Category' defaultOpen={false}>
          <div className='pt-2 pb-1 space-y-2.5'>
            {availableFilters.categories.map(cat => (
              <FilterCheckbox
                key={cat.slug}
                label={cat.name}
                count={cat.count}
                checked={(currentFilters.category || []).includes(cat.slug)}
                isLoading={
                  isPending && activeFilterId === `category-${cat.slug}`
                }
                onChange={() => {
                  handleCheckboxChange('category', cat.slug)
                }}
              />
            ))}
          </div>
        </FilterSection>
      )}

      {/* 2. Condition */}
      {availableFilters.conditions.length > 0 && (
        <FilterSection title='Condition' defaultOpen={true}>
          <div className='pt-2 pb-1 space-y-2.5'>
            {availableFilters.conditions.map(condition => (
              <FilterCheckbox
                key={condition}
                label={condition}
                checked={(currentFilters.condition || []).includes(condition)}
                isLoading={
                  isPending && activeFilterId === `condition-${condition}`
                }
                onChange={() => {
                  handleCheckboxChange('condition', condition)
                }}
              />
            ))}
          </div>
        </FilterSection>
      )}

      {/* 3. Brand */}
      {availableFilters.brands.length > 0 && (
        <FilterSection title='Brand' defaultOpen={true}>
          <div className='pt-2 pb-1 space-y-2.5'>
            {availableFilters.brands.map(brand => (
              <FilterCheckbox
                key={brand.slug}
                label={brand.name}
                checked={(currentFilters.brand || []).includes(brand.slug)}
                isLoading={
                  isPending && activeFilterId === `brand-${brand.slug}`
                }
                onChange={() => {
                  handleCheckboxChange('brand', brand.slug)
                }}
              />
            ))}
          </div>
        </FilterSection>
      )}

      {/* 4. Storage */}
      {availableFilters.storages.length > 0 && (
        <FilterSection title='Storage' defaultOpen={false}>
          <div className='pt-2 pb-1 space-y-2.5'>
            {availableFilters.storages.map(storage => (
              <FilterCheckbox
                key={storage}
                label={storage}
                checked={(currentFilters.storage || []).includes(storage)}
                isLoading={isPending && activeFilterId === `storage-${storage}`}
                onChange={() => {
                  handleCheckboxChange('storage', storage)
                }}
              />
            ))}
          </div>
        </FilterSection>
      )}

      {/* 5. Color (The "Tinted Checkbox" Redesign) */}
      {availableFilters.colors.length > 0 && (
        <FilterSection title='Color' defaultOpen={false}>
          <div className='pt-2 pb-1 space-y-2.5 flex flex-wrap gap-x-4 gap-y-2.5'>
            {availableFilters.colors.map(colorFamily => (
              <FilterCheckbox
                key={colorFamily}
                label={colorFamily}
                tintHex={
                  COLOR_FAMILY_HEX_MAP[colorFamily.toLowerCase()] || '#cccccc'
                }
                checked={(currentFilters.color || []).includes(colorFamily)}
                isLoading={
                  isPending && activeFilterId === `color-${colorFamily}`
                }
                onChange={() => {
                  handleCheckboxChange('color', colorFamily)
                }}
              />
            ))}
          </div>
        </FilterSection>
      )}

      {/* 6. Price Filter */}
      {availableFilters.priceRange.max > 0 && (
        <FilterSection title='Price Range' defaultOpen={true}>
          <RangeSlider
            min={availableFilters.priceRange.min}
            max={availableFilters.priceRange.max}
            value={[
              currentFilters.priceMin ?? availableFilters.priceRange.min,
              currentFilters.priceMax ?? availableFilters.priceRange.max,
            ]}
            onValueCommit={handlePriceCommit}
          />
        </FilterSection>
      )}
    </div>
  )
}

export function FilterSidebar(props: CatalogFilterSidebarProps) {
  return (
    <Suspense>
      <FilterSidebarInner {...props} />
    </Suspense>
  )
}
