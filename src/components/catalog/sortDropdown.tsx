'use client'

import type { SortDropdownProps } from '@app-types/ui/components'
import { useRouter, useSearchParams } from 'next/navigation'
import { Dropdown } from '@components/ui/inputs/dropdown'

export function SortDropdown({ currentSort, categorySlug }: SortDropdownProps) {
  const router = useRouter()
  const searchParams = useSearchParams()

  const options = [
    { value: 'newest', label: 'Newest Arrivals' },
    { value: 'price-asc', label: 'Price: Low to High' },
    { value: 'price-desc', label: 'Price: High to Low' },
  ]

  const handleSortChange = (newSort: string) => {
    const params = new URLSearchParams(searchParams.toString())

    if (newSort === 'newest') params.delete('sort')
    else params.set('sort', newSort)

    params.delete('page')

    const basePath = categorySlug ? `/shop/${categorySlug}` : '/shop'
    router.push(`${basePath}?${params.toString()}`)
  }

  return (
    <div className='flex items-center gap-2'>
      <span className='text-sm font-medium text-ink-muted select-none'>
        Sort by:
      </span>
      <div className='min-w-[180px]'>
        <Dropdown
          options={options}
          value={currentSort || 'newest'}
          onChange={handleSortChange}
        />
      </div>
    </div>
  )
}
