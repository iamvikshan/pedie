'use client'

import { useState, useEffect } from 'react'
import { TbSearch, TbFilter } from 'react-icons/tb'
import { useDebouncedCallback } from 'use-debounce'

interface FilterOption {
  label: string
  value: string
}

interface FilterConfig {
  key: string
  label: string
  options: FilterOption[]
}

interface DataTableToolbarProps {
  searchValue: string
  searchPlaceholder?: string
  onSearchChange: (value: string) => void
  filters?: FilterConfig[]
  filterValues?: Record<string, string>
  onFilterChange?: (key: string, value: string) => void
  selectedCount?: number
  bulkActions?: Array<{
    label: string
    onClick: () => void
  }>
}

export function DataTableToolbar({
  searchValue,
  searchPlaceholder = 'Search...',
  onSearchChange,
  filters,
  filterValues,
  onFilterChange,
  selectedCount = 0,
  bulkActions,
}: DataTableToolbarProps) {
  const [localSearch, setLocalSearch] = useState(searchValue)

  useEffect(() => {
    if (searchValue === '') {
      const t = setTimeout(() => setLocalSearch(''), 0)
      return () => clearTimeout(t)
    }
    return undefined
  }, [searchValue])

  const debouncedSearch = useDebouncedCallback((value: string) => {
    onSearchChange(value)
  }, 300)

  const handleSearchInput = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = e.target.value
    setLocalSearch(val)
    debouncedSearch(val)
  }

  return (
    <div className='flex flex-wrap items-center justify-between gap-4 py-4'>
      {/* Left Side: Search & Filters */}
      <div className='flex flex-1 flex-wrap items-center gap-3'>
        {/* Pedie 2.0 Search Pill */}
        <div className='group relative flex w-full max-w-sm items-center overflow-hidden rounded-full border border-border bg-surface shadow-sm transition-all focus-within:border-primary/50 focus-within:ring-2 focus-within:ring-primary/20'>
          <TbSearch className='absolute left-3.5 h-4 w-4 text-ink-muted transition-colors group-focus-within:text-primary' />
          <input
            type='text'
            placeholder={searchPlaceholder}
            value={localSearch}
            onChange={handleSearchInput}
            className='h-10 w-full bg-transparent pl-10 pr-4 text-sm text-ink placeholder:text-ink-muted focus:outline-none'
            aria-label='Search data'
          />
        </div>

        {/* Pedie 2.0 Select Dropdowns */}
        {filters?.map(filter => (
          <div key={filter.key} className='relative flex items-center'>
            <TbFilter className='absolute left-3 h-4 w-4 pointer-events-none text-ink-muted' />
            <select
              value={filterValues?.[filter.key] ?? ''}
              onChange={e => onFilterChange?.(filter.key, e.target.value)}
              className='h-10 appearance-none rounded-full border border-border bg-surface pl-9 pr-10 text-sm font-medium text-ink shadow-sm transition-colors hover:bg-surface-variant focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary'
              aria-label={filter.label}
            >
              <option value=''>{filter.label}</option>
              {filter.options.map(opt => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
            {/* Custom chevron for the native select */}
            <div className='pointer-events-none absolute right-3 flex items-center'>
              <svg
                className='h-4 w-4 text-ink-muted'
                fill='none'
                stroke='currentColor'
                viewBox='0 0 24 24'
              >
                <path
                  strokeLinecap='round'
                  strokeLinejoin='round'
                  strokeWidth={2}
                  d='M19 9l-7 7-7-7'
                />
              </svg>
            </div>
          </div>
        ))}
      </div>

      {/* Right Side: Bulk Actions */}
      {selectedCount > 0 && bulkActions && (
        <div className='flex items-center gap-4 animate-in fade-in slide-in-from-right-4'>
          <span className='rounded-md bg-info/10 px-2.5 py-1 text-xs font-bold uppercase tracking-wider text-info'>
            {selectedCount} Selected
          </span>
          <div className='flex gap-2'>
            {bulkActions.map(action => (
              <button
                key={action.label}
                type='button'
                onClick={action.onClick}
                className='flex h-10 items-center justify-center rounded-full bg-ink px-5 text-sm font-bold text-surface shadow-md transition-all hover:bg-ink/90 active:scale-95'
              >
                {action.label}
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}
