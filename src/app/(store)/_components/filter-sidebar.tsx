"use client"

import { useRouter, useSearchParams } from "next/navigation"
import { Suspense, useTransition, useState, useEffect } from "react"
import { PublicCategoriesRow, PublicBrandsRow } from "@app-types/supazod"
import { RangeSlider } from "@/app/(store)/_components/range-slider"
import { FilterSection } from "@/app/(store)/_components/filter-section"
import { FilterCheckbox } from "@/app/(store)/_components/filter-checkbox"
import { useFilterStore } from "@/store/filterStore"

export type CatalogFilterSidebarProps = {
  categorySlug?: string
  currentFilters: {
    category?: string[]
    brand?: string[]
    condition?: string[]
    storage?: string[]
    color_family?: string[]
    priceMin?: number
    priceMax?: number
  }
  availableFilters: {
    category: PublicCategoriesRow[]
    brand: PublicBrandsRow[]
    condition: string[]
    storage: string[]
    color_family: {
      name_key: string
      hex_code: string
    }[]
    priceRange: {
      min: number
      max: number
    }
  }
}

function updateFilterParams(
  params: URLSearchParams,
  key: string,
  values: string[] | string | null | undefined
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
    const basePath = categorySlug ? `/shop/${categorySlug}` : "/shop"
    startTransition(() => {
      router.push(`${basePath}?${params.toString()}`, { scroll: false })
    })
  }

  const handleCheckboxChange = (key: string, value: string) => {
    setActiveFilterId(`${key}-${value}`)

    const currentValues =
      (currentFilters[key as keyof typeof currentFilters] as
        | string[]
        | undefined) ?? []
    const newValues = currentValues.includes(value)
      ? currentValues.filter(v => v !== value)
      : [...currentValues, value]

    const params = updateFilterParams(
      new URLSearchParams(searchParams.toString()),
      key,
      newValues,
    )
    pushUpdate(params)
  }

  const handlePriceCommit = (value: [number, number]) => {
    let params = new URLSearchParams(searchParams.toString())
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
      {availableFilters.category.length > 0 && (
        <FilterSection title='Category' defaultOpen={false}>
          <div className='pt-2 pb-1 space-y-2.5'>
            {availableFilters.category.map((cat: PublicCategoriesRow) => (
              <FilterCheckbox
                key={cat.slug}
                label={cat.name ?? ""}
                checked={(currentFilters.category ?? []).includes(
                  cat.slug ?? "",
                )}
                isLoading={
                  isPending && activeFilterId === `category-${cat.slug}`
                }
                onChange={() => {
                  handleCheckboxChange("category", cat.slug ?? "")
                }}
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
              <FilterCheckbox
                key={condition}
                label={condition}
                checked={(currentFilters.condition ?? []).includes(condition)}
                isLoading={
                  isPending && activeFilterId === `condition-${condition}`
                }
                onChange={() => {
                  handleCheckboxChange("condition", condition)
                }}
              />
            ))}
          </div>
        </FilterSection>
      )}

      {/* 3. Brand */}
      {availableFilters.brand.length > 0 && (
        <FilterSection title='Brand' defaultOpen={true}>
          <div className='pt-2 pb-1 space-y-2.5'>
            {availableFilters.brand.map((brand: PublicBrandsRow) => (
              <FilterCheckbox
                key={brand.slug}
                label={brand.name ?? ""}
                checked={(currentFilters.brand ?? []).includes(
                  brand.slug ?? "",
                )}
                isLoading={
                  isPending && activeFilterId === `brand-${brand.slug}`
                }
                onChange={() => {
                  handleCheckboxChange("brand", brand.slug ?? "")
                }}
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
              <FilterCheckbox
                key={storage}
                label={storage}
                checked={(currentFilters.storage ?? []).includes(storage)}
                isLoading={isPending && activeFilterId === `storage-${storage}`}
                onChange={() => {
                  handleCheckboxChange("storage", storage)
                }}
              />
            ))}
          </div>
        </FilterSection>
      )}

      {/* 5. Color */}
      {availableFilters.color_family.length > 0 && (
        <FilterSection title='Color' defaultOpen={false}>
          <div className='pt-2 pb-1 space-y-2.5 flex flex-wrap gap-x-4 gap-y-2.5'>
            {availableFilters.color_family.map(
              (colorFamily: { name_key: string; hex_code: string }) => (
                <FilterCheckbox
                  key={colorFamily.name_key}
                  label={colorFamily.name_key}
                  tintHex={colorFamily.hex_code}
                  checked={(currentFilters.color_family ?? []).includes(
                    colorFamily.name_key,
                  )}
                  isLoading={
                    isPending &&
                    activeFilterId === `color_family-${colorFamily.name_key}`
                  }
                  onChange={() => {
                    handleCheckboxChange("color_family", colorFamily.name_key)
                  }}
                />
              ),
            )}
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
