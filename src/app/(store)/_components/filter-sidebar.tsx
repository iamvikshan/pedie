"use client"

import { FilterCheckbox } from "@/app/(store)/_components/filter-checkbox"
import { FilterSection } from "@/app/(store)/_components/filter-section"
import { RangeSlider } from "@/app/(store)/_components/range-slider"
import type { CatalogFilters } from "@schemas/offers"
import type { UiFacets } from "@data/filters"
import { useFilterStore } from "@/store/filterStore"
import type { PublicCategoriesRow } from "@schemas/supazod"
import { useRouter, useSearchParams, usePathname } from "next/navigation"
import {
  Suspense,
  useCallback,
  useEffect,
  useMemo,
  useState,
  useTransition,
  memo,
} from "react"
import { Button } from "@/components/ui/button"

export type CatalogFilterSidebarProps = {
  category_slug?: PublicCategoriesRow["slug"]
  currentFilters: CatalogFilters
  availableFilters: UiFacets
}

function updateFilterParams(
  params: URLSearchParams,
  key: string,
  values: string[] | string | null | undefined,
): URLSearchParams {
  const newParams = new URLSearchParams(params.toString())
  if (values === null || values === undefined) {
    newParams.delete(key)
  } else if (Array.isArray(values)) {
    if (values.length === 0) {
      newParams.delete(key)
    } else {
      newParams.set(key, values.join(","))
    }
  } else {
    if (values === "") {
      newParams.delete(key)
    } else {
      newParams.set(key, values)
    }
  }
  return newParams
}

function getFilterValues(params: URLSearchParams, key: string): string[] {
  const value = params.get(key)
  if (!value) return []

  return [
    ...new Set(
      value
        .split(",")
        .map(part => part.trim())
        .filter(Boolean),
    ),
  ]
}

type FilterCheckboxItemProps = {
  filterKey: string
  value: string
  label: string
  checked: boolean
  isLoading: boolean
  onChange: (key: string, value: string) => void
  tintHex?: string
}

const FilterCheckboxItem = memo(function FilterCheckboxItem({
  filterKey,
  value,
  label,
  checked,
  isLoading,
  onChange,
  tintHex,
}: FilterCheckboxItemProps) {
  const handleChange = useCallback(() => {
    onChange(filterKey, value)
  }, [onChange, filterKey, value])

  return (
    <FilterCheckbox
      label={label}
      checked={checked}
      isLoading={isLoading}
      onChange={handleChange}
      tintHex={tintHex}
    />
  )
})

function FilterSidebarInner({
  availableFilters,
  currentFilters,
}: CatalogFilterSidebarProps) {
  const router = useRouter()
  const searchParams = useSearchParams()
  const pathname = usePathname()

  const [isPending, startTransition] = useTransition()
  const setIsFiltering = useFilterStore(s => s.setIsFiltering)

  // Broadcast the transition state globally for the "Dim & Spin" grid
  useEffect(() => {
    setIsFiltering(isPending)
  }, [isPending, setIsFiltering])

  const [activeFilterId, setActiveFilterId] = useState<string | null>(null)

  // Optimistic params: accumulates rapid clicks during a pending transition so
  // each click reads the latest intended state, not the stale server props.
  // Reconcile with the committed URL after all queued transitions settle.
  const [optimisticParams, setOptimisticParams] = useState(
    () => new URLSearchParams(searchParams.toString()),
  )
  useEffect(() => {
    if (!isPending) {
      setOptimisticParams(new URLSearchParams(searchParams.toString()))
    }
  }, [isPending, searchParams])

  const pushUpdate = useCallback(
    (params: URLSearchParams) => {
      params.delete("page")
      setOptimisticParams(params)
      const basePath = pathname
      startTransition(() => {
        router.push(`${basePath}?${params.toString()}`, { scroll: false })
      })
    },
    [pathname, router],
  )

  const handleCheckboxChange = useCallback(
    (key: string, value: string) => {
      setActiveFilterId(`${key}-${value}`)

      // Read from optimisticParams (not stale currentFilters) so rapid clicks
      // accumulate correctly during a pending transition.
      const current = getFilterValues(optimisticParams, key)
      const newValues = current.includes(value)
        ? current.filter(v => v !== value)
        : [...current, value]

      const params = updateFilterParams(
        new URLSearchParams(optimisticParams.toString()),
        key,
        newValues,
      )
      pushUpdate(params)
    },
    [optimisticParams, pushUpdate],
  )

  const handlePriceCommit = useCallback(
    (value: [number, number]) => {
      let params = new URLSearchParams(optimisticParams.toString())
      params = updateFilterParams(
        params,
        "priceMin",
        value[0] > availableFilters.priceRange.min ? value[0].toString() : null,
      )
      params = updateFilterParams(
        params,
        "priceMax",
        value[1] < availableFilters.priceRange.max ? value[1].toString() : null,
      )
      pushUpdate(params)
    },
    [
      optimisticParams,
      availableFilters.priceRange.min,
      availableFilters.priceRange.max,
      pushUpdate,
    ],
  )

  const priceValue: [number, number] = useMemo(() => {
    const minStr = optimisticParams.get("priceMin")
    const maxStr = optimisticParams.get("priceMax")
    const min = minStr ? parseInt(minStr, 10) : availableFilters.priceRange.min
    const max = maxStr ? parseInt(maxStr, 10) : availableFilters.priceRange.max
    return [
      Number.isFinite(min) ? min : availableFilters.priceRange.min,
      Number.isFinite(max) ? max : availableFilters.priceRange.max,
    ]
  }, [
    optimisticParams,
    availableFilters.priceRange.min,
    availableFilters.priceRange.max,
  ])

  // Derive checked state from optimisticParams so the UI reflects rapid clicks
  // immediately, even before the server transition commits.
  const isChecked = useCallback(
    (key: string, value: string) =>
      getFilterValues(optimisticParams, key).includes(value),
    [optimisticParams],
  )

  const handleClearAll = useCallback(() => {
    pushUpdate(new URLSearchParams())
  }, [pushUpdate])

  const handleDiscountToggle = useCallback(() => {
    setActiveFilterId("hasDiscount")
    const current = optimisticParams.get("hasDiscount")
    const params = updateFilterParams(
      new URLSearchParams(optimisticParams.toString()),
      "hasDiscount",
      current === "true" ? null : "true",
    )
    pushUpdate(params)
  }, [optimisticParams, pushUpdate])

  return (
    <div className='w-full flex flex-col gap-8'>
      {/* Header */}
      <div className='flex items-center justify-between border-b border-border/50 pb-3'>
        <span className='text-xs font-bold text-muted-foreground uppercase tracking-wider select-none'>
          Filter parameters
        </span>
        {Object.keys(currentFilters).length > 0 && (
          <Button
            variant='ghost'
            size='sm'
            onClick={handleClearAll}
            className='h-auto p-0 text-xs text-primary hover:underline font-bold transition-all active:scale-95 hover:bg-transparent'
          >
            Clear all
          </Button>
        )}
      </div>

      {/* 0. Special Deals */}
      <FilterSection title='Deals' defaultOpen={true}>
        <div className='pt-2 pb-1 space-y-2.5'>
          <FilterCheckboxItem
            filterKey='hasDiscount'
            value='true'
            label='On Sale'
            checked={optimisticParams.get("hasDiscount") === "true"}
            isLoading={isPending && activeFilterId === "hasDiscount"}
            onChange={handleDiscountToggle}
          />
        </div>
      </FilterSection>

      {/* 1. Category */}
      {availableFilters.category.length > 0 && (
        <FilterSection title='Category' defaultOpen={false}>
          <div className='pt-2 pb-1 space-y-2.5'>
            {availableFilters.category.map(cat => (
              <FilterCheckboxItem
                key={cat.slug}
                filterKey='category'
                value={cat.slug}
                label={cat.name}
                checked={isChecked("category", cat.slug)}
                isLoading={
                  isPending && activeFilterId === `category-${cat.slug}`
                }
                onChange={handleCheckboxChange}
              />
            ))}
          </div>
        </FilterSection>
      )}

      {/* 2. Condition */}
      {availableFilters.condition.length > 0 && (
        <FilterSection title='Condition' defaultOpen={true}>
          <div className='pt-2 pb-1 space-y-2.5'>
            {availableFilters.condition.map((condition: string) => (
              <FilterCheckboxItem
                key={condition}
                filterKey='condition'
                value={condition}
                label={condition}
                checked={isChecked("condition", condition)}
                isLoading={
                  isPending && activeFilterId === `condition-${condition}`
                }
                onChange={handleCheckboxChange}
              />
            ))}
          </div>
        </FilterSection>
      )}

      {/* 3. Brand */}
      {availableFilters.brand.length > 0 && (
        <FilterSection title='Brand' defaultOpen={true}>
          <div className='pt-2 pb-1 space-y-2.5'>
            {availableFilters.brand.map(brand => (
              <FilterCheckboxItem
                key={brand.slug}
                filterKey='brand'
                value={brand.slug}
                label={brand.name}
                checked={isChecked("brand", brand.slug)}
                isLoading={
                  isPending && activeFilterId === `brand-${brand.slug}`
                }
                onChange={handleCheckboxChange}
              />
            ))}
          </div>
        </FilterSection>
      )}

      {/* 4. Storage */}
      {availableFilters.storage.length > 0 && (
        <FilterSection title='Storage' defaultOpen={false}>
          <div className='pt-2 pb-1 space-y-2.5'>
            {availableFilters.storage.map((storage: string) => (
              <FilterCheckboxItem
                key={storage}
                filterKey='storage'
                value={storage}
                label={storage}
                checked={isChecked("storage", storage)}
                isLoading={isPending && activeFilterId === `storage-${storage}`}
                onChange={handleCheckboxChange}
              />
            ))}
          </div>
        </FilterSection>
      )}

      {/* 5. Color */}
      {availableFilters.color_family.length > 0 && (
        <FilterSection title='Color' defaultOpen={false}>
          <div className='pt-2 pb-1 space-y-2.5 flex flex-wrap gap-x-4 gap-y-2.5'>
            {availableFilters.color_family.map(colorFamily => (
              <FilterCheckboxItem
                key={colorFamily.name}
                filterKey='color_family'
                value={colorFamily.name}
                label={colorFamily.name}
                tintHex={colorFamily.hex_code}
                checked={isChecked("color_family", colorFamily.name)}
                isLoading={
                  isPending &&
                  activeFilterId === `color_family-${colorFamily.name}`
                }
                onChange={handleCheckboxChange}
              />
            ))}
          </div>
        </FilterSection>
      )}

      {/* 6. Dynamic Attribute Filters */}
      {Object.entries(availableFilters.attributes).map(
        ([attrCode, optionCounts]) => (
          <FilterSection
            key={attrCode}
            title={attrCode.charAt(0).toUpperCase() + attrCode.slice(1)}
            defaultOpen={false}
          >
            <div className='pt-2 pb-1 space-y-2.5'>
              {Object.keys(optionCounts).map(optionValue => {
                const filterKey = `attr_${attrCode}`
                return (
                  <FilterCheckboxItem
                    key={optionValue}
                    filterKey={filterKey}
                    value={optionValue}
                    label={optionValue}
                    checked={isChecked(filterKey, optionValue)}
                    isLoading={
                      isPending &&
                      activeFilterId === `${filterKey}-${optionValue}`
                    }
                    onChange={handleCheckboxChange}
                  />
                )
              })}
            </div>
          </FilterSection>
        ),
      )}

      {/* 7. Price Filter */}
      {availableFilters.priceRange.max > 0 && (
        <FilterSection title='Price Range' defaultOpen={true}>
          <RangeSlider
            min={availableFilters.priceRange.min}
            max={availableFilters.priceRange.max}
            value={priceValue}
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
