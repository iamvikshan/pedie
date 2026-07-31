"use client"

import { useCallback } from "react"
import { useRouter, useSearchParams, usePathname } from "next/navigation"
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"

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

  const handleValueChange = useCallback(
    (val: string | null) => {
      if (val) handleSortChange(val)
    },
    [handleSortChange],
  )

  return (
    <div className='flex items-center gap-2'>
      <span className='text-sm font-medium text-muted-foreground select-none'>
        Sort by:
      </span>
      <div className='min-w-[180px]'>
        <Select
          value={currentSort ?? "newest"}
          onValueChange={handleValueChange}
        >
          <SelectTrigger className='w-[180px] max-w-full h-9'>
            <SelectValue placeholder='Sort by' />
          </SelectTrigger>
          <SelectContent>
            <SelectGroup>
              {SORT_OPTIONS.map(opt => (
                <SelectItem key={opt.value} value={opt.value}>
                  <span className='truncate'>{opt.label}</span>
                </SelectItem>
              ))}
            </SelectGroup>
          </SelectContent>
        </Select>
      </div>
    </div>
  )
}
