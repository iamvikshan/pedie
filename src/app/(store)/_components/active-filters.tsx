"use client"

import { PublicCategoriesRow, PublicBrandsRow } from "@app-types/supazod"
import { Badge } from "@components/ui/badge"
import { Button } from "@components/ui/button"
import { useRouter, useSearchParams } from "next/navigation"
import { useTransition } from "react"
import { TbX } from "react-icons/tb"

export type ActiveFiltersProps = {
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
  }
  categorySlug?: string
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

export function ActiveFilters({
  currentFilters,
  availableFilters,
  categorySlug,
}: ActiveFiltersProps) {
  const router = useRouter()
  const searchParams = useSearchParams()
  const [isPending, startTransition] = useTransition()

  const hasFilters = Object.values(currentFilters).some(v =>
    Array.isArray(v) ? v.length > 0 : Boolean(v),
  )

  if (!hasFilters) return null

  // Safely remove a filter and update the URL as a seamless SPA transition
  const removeFilter = (key: string, valueToRemove?: string) => {
    let params = new URLSearchParams(searchParams.toString())

    if (valueToRemove) {
      const currentValues = params.get(key)?.split(",") ?? []
      const newValues = currentValues.filter(v => v !== valueToRemove)
      params = updateFilterParams(params, key, newValues)
    } else {
      params = updateFilterParams(params, key, null)
    }

    const basePath = categorySlug ? `/shop/${categorySlug}` : "/shop"
    startTransition(() => {
      router.push(`${basePath}?${params.toString()}`, { scroll: false })
    })
  }

  const clearAll = () => {
    const basePath = categorySlug ? `/shop/${categorySlug}` : "/shop"
    startTransition(() => {
      router.push(basePath, { scroll: false })
    })
  }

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
      <Button
        type='button'
        variant='ghost'
        size='icon'
        onClick={() => {
          removeFilter(key, value)
        }}
        className='ml-1 text-ink-muted hover:text-error transition-colors active:scale-90 h-6 w-6 p-0'
        aria-label={`Remove ${key} filter: ${value}`}
      >
        <TbX className='h-3.5 w-3.5' aria-hidden='true' />
      </Button>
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
      <Button
        type='button'
        variant='ghost'
        size='icon'
        onClick={() => {
          removeFilter(key, value)
        }}
        className='ml-1 text-ink-muted hover:text-error transition-colors active:scale-90 h-6 w-6 p-0'
        aria-label={`Remove ${key} filter: ${value}`}
      >
        <TbX className='h-3.5 w-3.5' aria-hidden='true' />
      </Button>
    </Badge>
  )

  return (
    <div className='flex flex-wrap items-center gap-2.5'>
      {/* Categories (Rich) */}
      {currentFilters.category?.map((categorySlug: string) => {
        const catData = availableFilters.category.find(
          c => c.slug === categorySlug,
        )
        return renderRichBadge(
          "category",
          categorySlug,
          catData?.name ?? categorySlug,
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
            onClick={() => {
              let params = new URLSearchParams(searchParams.toString())
              params = updateFilterParams(params, "priceMin", null)
              params = updateFilterParams(params, "priceMax", null)

              const basePath = categorySlug ? `/shop/${categorySlug}` : "/shop"
              startTransition(() => {
                router.push(`${basePath}?${params.toString()}`, {
                  scroll: false,
                })
              })
            }}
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
