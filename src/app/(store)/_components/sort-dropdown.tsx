"use client"

import { useCallback } from "react"
import { useRouter, useSearchParams, usePathname } from "next/navigation"
import { Dropdown } from "@components/ui/inputs/banned-dropdown"

export type SortDropdownProps = {
  currentSort?: string
}

const SORT_OPTIONS = [
  { value: "newest", label: "Newest Arrivals" },
  { value: "price-asc", label: "Price: Low to High" },
  { value: "price-desc", label: "Price: High to Low" },
]

export function SortDropdown({ currentSort }: SortDropdownProps) {
  const router = useRouter()
  const searchParams = useSearchParams()
  const pathname = usePathname()

  const handleSortChange = useCallback(
    (newSort: string) => {
      const params = new URLSearchParams(searchParams.toString())

      if (newSort === "newest") params.delete("sort")
      else params.set("sort", newSort)

      params.delete("page")

      const basePath = pathname
      router.push(`${basePath}?${params.toString()}`)
    },
    [searchParams, pathname, router],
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
