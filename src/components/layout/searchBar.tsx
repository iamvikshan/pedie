'use client'

import { useRouter } from 'next/navigation'
import { useCallback, useEffect, useRef, useState } from 'react'
import { TbSearch, TbLoader2 } from 'react-icons/tb'
import { useDebouncedCallback } from 'use-debounce'

interface SearchBarProps {
  defaultExpanded?: boolean
}

interface Suggestion {
  brandName?: string
  name: string
  slug: string
  category?: string
  minPrice?: number
}

export function SearchBar({ defaultExpanded = false }: SearchBarProps) {
  const [isExpanded, setIsExpanded] = useState(defaultExpanded)
  const [query, setQuery] = useState('')
  const [suggestions, setSuggestions] = useState<Suggestion[]>([])
  const [showDropdown, setShowDropdown] = useState(false)
  const [activeIndex, setActiveIndex] = useState(-1)
  const [isLoading, setIsLoading] = useState(false) // Added loading state

  const router = useRouter()
  const inputRef = useRef<HTMLInputElement>(null)
  const dropdownRef = useRef<HTMLUListElement>(null)
  const blurTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  const fetchSuggestions = useDebouncedCallback(async (q: string) => {
    if (q.length < 2) {
      setSuggestions([])
      setShowDropdown(false)
      setIsLoading(false)
      return
    }

    try {
      const res = await fetch(
        `/api/search/suggestions?q=${encodeURIComponent(q)}`
      )
      if (res.ok) {
        const data: Suggestion[] = await res.json()
        setSuggestions(data)
        setShowDropdown(data.length > 0)
        setActiveIndex(-1)
      } else {
        setSuggestions([])
        setShowDropdown(false)
      }
    } catch {
      setSuggestions([])
      setShowDropdown(false)
    } finally {
      setIsLoading(false)
    }
  }, 300)

  const navigateToSearch = useCallback(
    (searchQuery: string) => {
      const trimmed = searchQuery.trim()
      if (trimmed) {
        setShowDropdown(false)
        setSuggestions([])
        inputRef.current?.blur() // Dismiss keyboard on mobile
        router.push(`/search?q=${encodeURIComponent(trimmed)}`)
      }
    },
    [router]
  )

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    navigateToSearch(query)
  }

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const value = e.target.value
    setQuery(value)

    if (value.length >= 2) {
      setIsLoading(true)
    } else {
      setIsLoading(false)
    }

    fetchSuggestions(value)
  }

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (!showDropdown || suggestions.length === 0) return

    switch (e.key) {
      case 'ArrowDown':
        e.preventDefault()
        setActiveIndex(prev => (prev < suggestions.length - 1 ? prev + 1 : 0))
        break
      case 'ArrowUp':
        e.preventDefault()
        setActiveIndex(prev => (prev > 0 ? prev - 1 : suggestions.length - 1))
        break
      case 'Enter':
        e.preventDefault()
        if (activeIndex >= 0 && activeIndex < suggestions.length) {
          const s = suggestions[activeIndex]
          navigateToSearch([s.brandName, s.name].filter(Boolean).join(' '))
        } else {
          navigateToSearch(query)
        }
        break
      case 'Escape':
        setShowDropdown(false)
        setActiveIndex(-1)
        break
    }
  }

  useEffect(() => {
    if (activeIndex >= 0 && dropdownRef.current) {
      const item = dropdownRef.current.children[activeIndex] as HTMLElement
      item?.scrollIntoView({ block: 'nearest' })
    }
  }, [activeIndex])

  const handleFormClick = () => {
    if (!isExpanded) {
      setIsExpanded(true)
      requestAnimationFrame(() => inputRef.current?.focus())
    } else {
      inputRef.current?.focus()
    }
  }

  const handleBlur = (e: React.FocusEvent<HTMLInputElement>) => {
    const relatedTarget = e.relatedTarget as HTMLElement | null
    if (relatedTarget?.closest('form') === e.currentTarget.closest('form')) {
      return
    }
    if (relatedTarget?.closest('[data-suggestions]')) {
      return
    }
    if (blurTimeoutRef.current) clearTimeout(blurTimeoutRef.current)
    blurTimeoutRef.current = setTimeout(() => {
      if (!query && !defaultExpanded) setIsExpanded(false)
      setShowDropdown(false)
    }, 200)
  }

  return (
    <div className='relative flex w-full items-center'>
      <form
        onSubmit={handleSubmit}
        onClick={handleFormClick}
        className={`flex cursor-text items-center overflow-hidden rounded-full glass-search transition-all duration-300 ${
          isExpanded ? 'w-full' : 'w-10 lg:w-full lg:max-w-lg'
        }`}
      >
        <button
          type='submit'
          className='flex h-10 w-10 shrink-0 items-center justify-center text-ink-muted hover:text-primary transition-colors lg:pointer-events-none'
          onClick={e => {
            if (!isExpanded) {
              e.preventDefault()
              setIsExpanded(true)
              requestAnimationFrame(() => inputRef.current?.focus())
            }
          }}
          aria-label='Search'
        >
          {isLoading ? (
            <TbLoader2 className='h-[18px] w-[18px] animate-spin text-primary' />
          ) : (
            <TbSearch className='h-[18px] w-[18px]' />
          )}
        </button>

        <input
          ref={inputRef}
          type='search'
          placeholder='Search for devices...'
          aria-label='Search devices'
          aria-autocomplete='list'
          aria-controls='search-suggestions'
          role='combobox'
          aria-expanded={showDropdown}
          value={query}
          onChange={handleInputChange}
          onKeyDown={handleKeyDown}
          onBlur={handleBlur}
          className={`h-10 w-full bg-transparent pr-2 text-sm text-ink placeholder:text-ink-muted focus:outline-none ${
            isExpanded ? 'opacity-100' : 'sr-only lg:not-sr-only lg:opacity-100'
          }`}
          tabIndex={0}
        />
      </form>

      {/* Autocomplete dropdown - Upgraded to glass and padded inner items */}
      {showDropdown && suggestions.length > 0 && (
        <ul
          ref={dropdownRef}
          id='search-suggestions'
          data-suggestions
          role='listbox'
          className='absolute top-full left-0 right-0 z-50 mt-2 max-h-80 overflow-y-auto rounded-2xl glass shadow-xl p-1.5 hide-scrollbar'
        >
          {suggestions.map((s, i) => (
            <li
              key={`${s.slug}-${i}`}
              role='option'
              aria-selected={i === activeIndex}
              className={`flex cursor-pointer items-center justify-between rounded-lg px-3 py-2.5 text-sm transition-colors ${
                i === activeIndex
                  ? 'bg-primary text-surface' // Solid highlight like Apple Spotlight
                  : 'text-ink hover:bg-surface-sunken'
              }`}
              onMouseDown={e => {
                // Prevent input blur before click registers
                e.preventDefault()
                navigateToSearch(
                  [s.brandName, s.name].filter(Boolean).join(' ')
                )
              }}
              onMouseEnter={() => setActiveIndex(i)}
            >
              <span
                className={`font-medium ${i === activeIndex ? 'text-surface' : ''}`}
              >
                {[s.brandName, s.name].filter(Boolean).join(' ')}
              </span>
              {s.category && (
                <span
                  className={`text-xs capitalize ${i === activeIndex ? 'text-surface/80' : 'text-ink-muted'}`}
                >
                  {s.category}
                </span>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
