'use client'

import { useState, useEffect } from 'react'
import { TbSearch, TbFilter } from 'react-icons/tb'
import { useDebouncedCallback } from 'use-debounce'
import type { DataTableToolbarProps } from '@app-types/ui/components'
import { Input } from '@components/ui/inputs/input'
import { Select } from '@components/ui/inputs/select'
import { Button } from '@components/ui/button'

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
          <Input
            type='text'
            placeholder={searchPlaceholder}
            value={localSearch}
            onChange={handleSearchInput}
            className='h-10 w-full bg-transparent border-0 pl-10 pr-4 text-sm focus:ring-0 shadow-none'
            aria-label='Search data'
          />
        </div>

        {/* Pedie 2.0 Select Dropdowns */}
        {filters?.map(filter => (
          <div key={filter.key} className='relative flex items-center'>
            <TbFilter className='absolute left-3 h-4 w-4 pointer-events-none text-ink-muted' />
            <Select
              value={filterValues?.[filter.key] ?? ''}
              onChange={e => onFilterChange?.(filter.key, e.target.value)}
              size='sm'
              className='pl-9'
              aria-label={filter.label}
            >
              <option value=''>{filter.label}</option>
              {filter.options.map(opt => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </Select>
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
              <Button
                key={action.label}
                type='button'
                variant='premium'
                size='sm'
                onClick={action.onClick}
                className='font-bold uppercase tracking-wide'
              >
                {action.label}
              </Button>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}
