"use client"

import { useCallback } from "react"
import { useRouter, useSearchParams } from "next/navigation"
import { Dropdown } from "@components/ui/inputs/dropdown"

import type { PublicCategoriesRow } from "@app-types/supazod"

export type SortDropdownProps = {
  currentSort?: string
  category_slug?: PublicCategoriesRow["slug"] | null
}

const SORT_OPTIONS = [
  { value: "newest", label: "Newest Arrivals" },
  { value: "price-asc", label: "Price: Low to High" },
  { value: "price-desc", label: "Price: High to Low" },
]

export function SortDropdown({
  currentSort,
  category_slug,
}: SortDropdownProps) {
  const router = useRouter()
  const searchParams = useSearchParams()

  const handleSortChange = useCallback(
    (newSort: string) => {
      const params = new URLSearchParams(searchParams.toString())

      if (newSort === "newest") params.delete("sort")
      else params.set("sort", newSort)

      params.delete("page")

      const basePath = category_slug ? `/shop/${category_slug}` : "/shop"
      router.push(`${basePath}?${params.toString()}`)
    },
    [searchParams, category_slug, router],
  )

  return (
    <div className='flex items-center gap-2'>
      <span className='text-sm font-medium text-ink-muted select-none'>
        Sort by:
      </span>
      <div className='min-w-[180px]'>
        <Dropdown
          options={SORT_OPTIONS}
          value={currentSort ?? "newest"}
          onChange={handleSortChange}
        />
      </div>
    </div>
  )
}
