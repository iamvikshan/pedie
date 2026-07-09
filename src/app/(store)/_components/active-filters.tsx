"use client"

import { PublicCategoriesRow, PublicBrandsRow } from "@app-types/supazod"
import { Badge } from "@components/ui/badge"
import { Button } from "@components/ui/button"
import { useRouter, useSearchParams } from "next/navigation"
import { useTransition, useCallback } from "react"
import { TbX } from "react-icons/tb"
import type { CatalogFilters } from "@/lib/schemas/offers"

type RemoveButtonProps = {
  filterKey: string
  value?: string
  onRemove: (key: string, value?: string) => void
  label: string
}

function RemoveButton({
  filterKey,
  value,
  onRemove,
  label,
}: RemoveButtonProps) {
  const handleClick = useCallback(() => {
    onRemove(filterKey, value)
  }, [filterKey, value, onRemove])

  return (
    <Button
      type='button'
      variant='ghost'
      size='icon'
      onClick={handleClick}
      className='ml-1 text-ink-muted hover:text-error transition-colors active:scale-90 h-6 w-6 p-0'
      aria-label={label}
    >
      <TbX className='h-3.5 w-3.5' aria-hidden='true' />
    </Button>
  )
}

export type ActiveFiltersProps = {
  currentFilters: CatalogFilters
  availableFilters: {
    category: PublicCategoriesRow[]
    brand: PublicBrandsRow[]
  }
  category_slug?: PublicCategoriesRow["slug"]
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

export function ActiveFilters({
  currentFilters,
  availableFilters,
  category_slug,
}: ActiveFiltersProps) {
  const router = useRouter()
  const searchParams = useSearchParams()
  const [isPending, startTransition] = useTransition()

  const hasFilters = Object.values(currentFilters).some(v =>
    Array.isArray(v) ? v.length > 0 : Boolean(v),
  )

  if (!hasFilters) return null

  // Safely remove a filter and update the URL as a seamless SPA transition
  const removeFilter = useCallback(
    (key: string, valueToRemove?: string) => {
      let params = new URLSearchParams(searchParams.toString())

      if (valueToRemove) {
        const currentValues = params.get(key)?.split(",") ?? []
        const newValues = currentValues.filter(v => v !== valueToRemove)
        params = updateFilterParams(params, key, newValues)
      } else {
        params = updateFilterParams(params, key, null)
      }

      const basePath = category_slug ? `/shop/${category_slug}` : "/shop"
      startTransition(() => {
        router.push(`${basePath}?${params.toString()}`, { scroll: false })
      })
    },
    [searchParams, category_slug, router],
  )

  const clearAll = useCallback(() => {
    const basePath = category_slug ? `/shop/${category_slug}` : "/shop"
    startTransition(() => {
      router.push(basePath, { scroll: false })
    })
  }, [category_slug, router])

  const handleClearPrice = useCallback(() => {
    let params = new URLSearchParams(searchParams.toString())
    params = updateFilterParams(params, "priceMin", null)
    params = updateFilterParams(params, "priceMax", null)

    const basePath = category_slug ? `/shop/${category_slug}` : "/shop"
    startTransition(() => {
      router.push(`${basePath}?${params.toString()}`, { scroll: false })
    })
  }, [searchParams, category_slug, router])

  // A generic renderer for text-based pills (Condition, Storage, Color)
  // UPGRADED: Now perfectly matches the rich badge UI
  const renderTextBadge = (key: string, value: string, label: string) => (
    <Badge
      key={`${key}-${value}`}
      variant='default'
      size='lg'
      className={`gap-1 border border-border bg-surface text-sm font-semibold shadow-sm transition-opacity ${isPending ? "opacity-50" : "opacity-100"}`}
    >
      <span>{label}</span>
      <RemoveButton
        filterKey={key}
        value={value}
        onRemove={removeFilter}
        label={`Remove ${key} filter: ${value}`}
      />
    </Badge>
  )

  // A rich renderer for media-based pills (Brands, Categories)
  const renderRichBadge = (
    key: string,
    value: string,
    label: string,
    imageUrl: string | null,
  ) => (
    <Badge
      key={`${key}-${value}`}
      variant='default'
      size='lg'
      className={`gap-2 border border-border bg-surface text-sm font-semibold shadow-sm transition-opacity ${isPending ? "opacity-50" : "opacity-100"}`}
    >
      {imageUrl && (
        /* eslint-disable-next-line @next/next/no-img-element */
        <img
          src={imageUrl}
          alt={label}
          className='h-4 w-4 object-contain rounded-full'
          loading='lazy'
        />
      )}
      <span>{label}</span>
      <RemoveButton
        filterKey={key}
        value={value}
        onRemove={removeFilter}
        label={`Remove ${key} filter: ${value}`}
      />
    </Badge>
  )

  return (
    <div className='flex flex-wrap items-center gap-2.5'>
      {/* Categories (Rich) */}
      {currentFilters.category?.map((catSlug: string) => {
        const catData = availableFilters.category.find(c => c.slug === catSlug)
        return renderRichBadge(
          "category",
          catSlug,
          catData?.name ?? catSlug,
          catData?.image ?? null,
        )
      })}

      {/* Brands (Rich) */}
      {currentFilters.brand?.map((brandSlug: string) => {
        const brandData = availableFilters.brand.find(b => b.slug === brandSlug)
        return renderRichBadge(
          "brand",
          brandSlug,
          brandData?.name ?? brandSlug,
          brandData?.logo ?? null,
        )
      })}
      {/* Standard Text Badges */}
      {currentFilters.condition?.map((condition: string) =>
        renderTextBadge(
          "condition",
          condition,
          condition.charAt(0).toUpperCase() + condition.slice(1),
        ),
      )}
      {currentFilters.storage?.map((storage: string) =>
        renderTextBadge("storage", storage, storage),
      )}
      {currentFilters.color_family?.map((color: string) =>
        renderTextBadge("color_family", color, color),
      )}

      {/* Price Slider Badge */}
      {(currentFilters.priceMin !== undefined ||
        currentFilters.priceMax !== undefined) && (
        <Badge
          variant='default'
          size='lg'
          className={`gap-1 border border-border bg-surface text-sm font-semibold shadow-sm transition-opacity ${isPending ? "opacity-50" : "opacity-100"}`}
        >
          <span>
            {currentFilters.priceMin
              ? `KES ${currentFilters.priceMin.toLocaleString()}`
              : "0"}
            {" - "}
            {currentFilters.priceMax
              ? `KES ${currentFilters.priceMax.toLocaleString()}`
              : "Any"}
          </span>
          <Button
            type='button'
            variant='ghost'
            size='icon'
            onClick={handleClearPrice}
            aria-label='Remove price range filter'
            className='ml-1 text-ink-muted hover:text-error transition-colors active:scale-90 h-6 w-6 p-0'
          >
            <TbX className='h-3.5 w-3.5' aria-hidden='true' />
          </Button>
        </Badge>
      )}

      {/* Clear All Button */}
      <Button
        type='button'
        variant='ghost'
        size='sm'
        onClick={clearAll}
        className='text-ink-muted hover:text-ink hover:underline ml-1 font-bold text-sm h-auto p-0 border-none bg-transparent hover:bg-transparent'
      >
        Clear all
      </Button>
    </div>
  )
}
