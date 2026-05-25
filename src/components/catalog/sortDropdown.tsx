'use client'

import { useState, useRef, useEffect } from 'react'
import type { SortOption } from '@app-types/ui/filters'
import type { SortDropdownProps } from '@app-types/ui/components'
import { useRouter, useSearchParams } from 'next/navigation'
import { TbChevronDown, TbCheck } from 'react-icons/tb'

export function SortDropdown({ currentSort, categorySlug }: SortDropdownProps) {
  const router = useRouter()
  const searchParams = useSearchParams()
  const [isOpen, setIsOpen] = useState(false)
  const containerRef = useRef<HTMLDivElement>(null)

  const options: { value: SortOption; label: string }[] = [
    { value: 'newest', label: 'Newest Arrivals' },
    { value: 'price-asc', label: 'Price: Low to High' },
    { value: 'price-desc', label: 'Price: High to Low' },
  ]

  const activeOption =
    options.find(opt => opt.value === currentSort) || options[0]

  const handleSortChange = (newSort: SortOption) => {
    const params = new URLSearchParams(searchParams.toString())

    if (newSort === 'newest') {
      params.delete('sort')
    } else {
      params.set('sort', newSort)
    }

    // Reset page when sorting changes
    params.delete('page')

    const basePath = categorySlug ? `/shop/${categorySlug}` : '/shop'
    router.push(`${basePath}?${params.toString()}`)
    setIsOpen(false)
  }

  // Handle click outside to close the dropdown
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target as Node)
      ) {
        setIsOpen(false)
      }
    }
    document.addEventListener('mousedown', handleClickOutside)
    return () => {
      document.removeEventListener('mousedown', handleClickOutside)
    }
  }, [])

  return (
    <div className='flex items-center gap-2 relative' ref={containerRef}>
      <span className='text-sm font-medium text-ink-muted select-none'>
        Sort by:
      </span>
      <button
        type='button'
        onClick={() => setIsOpen(!isOpen)}
        className='flex items-center justify-between gap-2 min-w-[160px] rounded-2xl border border-border/50 bg-surface-variant/30 text-ink text-sm px-4 py-2 hover:border-primary/50 transition-colors duration-200 focus:outline-none focus:ring-2 focus:ring-primary/50'
        aria-haspopup='listbox'
        aria-expanded={isOpen}
      >
        <span>{activeOption.label}</span>
        <TbChevronDown
          className={`h-4 w-4 text-ink-muted transition-transform duration-200 ${isOpen ? 'rotate-180' : ''}`}
        />
      </button>

      {isOpen && (
        <ul
          className='absolute right-0 top-full mt-2 z-30 min-w-[180px] rounded-2xl glass border border-border/20 shadow-xl p-2 flex flex-col gap-1 overflow-hidden animate-in fade-in slide-in-from-top-1 duration-200'
          role='listbox'
        >
          {options.map(option => {
            const isSelected = option.value === currentSort
            return (
              <li key={option.value} role='option' aria-selected={isSelected}>
                <button
                  type='button'
                  onClick={() => handleSortChange(option.value)}
                  className={`w-full flex items-center justify-between text-left text-sm px-3 py-2 rounded-xl transition-all duration-200 ${
                    isSelected
                      ? 'bg-primary/10 text-primary font-bold'
                      : 'text-ink hover:bg-surface-variant'
                  }`}
                >
                  <span>{option.label}</span>
                  {isSelected && (
                    <TbCheck className='h-4 w-4 text-primary shrink-0' />
                  )}
                </button>
              </li>
            )
          })}
        </ul>
      )}
    </div>
  )
}
