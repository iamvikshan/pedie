"use client"

import { useRouter } from "next/navigation"
import { useCallback, useEffect, useRef, useState } from "react"
import type { SyntheticEvent } from "react"
import { TbSearch, TbLoader2 } from "react-icons/tb"
import { useDebouncedCallback } from "use-debounce"
import Image from "next/image"
import { GlassPopout } from "@/app/(store)/_components/glass-popout"
import { publicGetSearchSuggestionsReturnsSchema } from "@schemas/supazod"
import type { PublicGetSearchSuggestionsReturns } from "@schemas/supazod"
import { Input } from "@components/ui/inputs/field"

type SearchBarProps = {
  defaultExpanded?: boolean
}

export function SearchBar({ defaultExpanded = false }: SearchBarProps) {
  const [isExpanded, setIsExpanded] = useState(defaultExpanded)
  const [query, setQuery] = useState("")
  const [suggestions, setSuggestions] =
    useState<PublicGetSearchSuggestionsReturns>([])
  const [showDropdown, setShowDropdown] = useState(false)
  const [activeIndex, setActiveIndex] = useState(-1)
  const [isLoading, setIsLoading] = useState(false)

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
        `/api/search/suggestions?q=${encodeURIComponent(q)}`,
      )
      if (res.ok) {
        const data = publicGetSearchSuggestionsReturnsSchema.parse(
          await res.json(),
        )
        setSuggestions(data)
        setShowDropdown(data.length > 0)
        setActiveIndex(-1)
      } else {
        setSuggestions([])
        setShowDropdown(false)
      }
    } catch (error) {
      console.error({ action: "fetchSuggestions", error })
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
        inputRef.current?.blur()
        router.push(`/search?q=${encodeURIComponent(trimmed)}`)
      }
    },
    [router],
  )

  const handleSubmit = useCallback(
    (e: SyntheticEvent<HTMLFormElement>) => {
      e.preventDefault()
      navigateToSearch(query)
    },
    [query, navigateToSearch],
  )

  const handleInputChange = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      const value = e.target.value
      setQuery(value)

      if (value.length >= 2) {
        setIsLoading(true)
      } else {
        setIsLoading(false)
      }

      void fetchSuggestions(value)
    },
    [fetchSuggestions],
  )

  const handleKeyDown = useCallback(
    (e: React.KeyboardEvent<HTMLInputElement>) => {
      if (!showDropdown || suggestions.length === 0) return

      switch (e.key) {
        case "ArrowDown":
          e.preventDefault()
          setActiveIndex(prev => (prev < suggestions.length - 1 ? prev + 1 : 0))
          break
        case "ArrowUp":
          e.preventDefault()
          setActiveIndex(prev => (prev > 0 ? prev - 1 : suggestions.length - 1))
          break
        case "Enter":
          e.preventDefault()
          if (activeIndex >= 0 && activeIndex < suggestions.length) {
            const s = suggestions[activeIndex]
            if (s) {
              navigateToSearch(s.name)
            }
          } else {
            navigateToSearch(query)
          }
          break
        case "Escape":
          setShowDropdown(false)
          setActiveIndex(-1)
          break
      }
    },
    [showDropdown, suggestions, activeIndex, query, navigateToSearch],
  )

  useEffect(() => {
    if (activeIndex >= 0 && dropdownRef.current) {
      const item = dropdownRef.current.children[activeIndex] as
        | HTMLElement
        | undefined
      if (!item) return
      item.scrollIntoView({ block: "nearest" })
    }
  }, [activeIndex])

  const handleFocus = useCallback(() => {
    setIsExpanded(true)
  }, [])

  const handleBlur = useCallback(
    (e: React.FocusEvent<HTMLInputElement>) => {
      const relatedTarget = e.relatedTarget as HTMLElement | null
      if (relatedTarget?.closest("form") === e.currentTarget.closest("form")) {
        return
      }
      if (relatedTarget?.closest("[data-suggestions]")) {
        return
      }
      if (blurTimeoutRef.current) clearTimeout(blurTimeoutRef.current)
      blurTimeoutRef.current = setTimeout(() => {
        if (!query && !defaultExpanded) setIsExpanded(false)
        setShowDropdown(false)
      }, 200)
    },
    [query, defaultExpanded],
  )

  const handleButtonClick = useCallback(
    (e: React.MouseEvent<HTMLButtonElement>) => {
      if (!isExpanded) {
        e.preventDefault()
        setIsExpanded(true)
        requestAnimationFrame(() => inputRef.current?.focus())
      }
    },
    [isExpanded],
  )

  const handleCloseDropdown = useCallback(() => {
    setShowDropdown(false)
  }, [])

  return (
    // 2. The Z-Index Trick: Boost this container above the global overlay when active
    <div
      className={`relative flex w-full items-center transition-all ${showDropdown ? "z-50" : ""}`}
    >
      <form onSubmit={handleSubmit} className='w-full'>
        <label
          // Shell owns the chrome: one border/ring lives here (glass pill +
          // a single focus-within ring). The Input inside is a bare primitive,
          // so there is no doubled border/ring.
          className={`flex cursor-text items-center overflow-hidden rounded-full glass-search transition-all duration-300 focus-within:ring-2 focus-within:ring-primary/50 ${
            isExpanded ? "w-full" : "w-10 lg:w-full lg:max-w-lg"
          } ${showDropdown ? "shadow-lg" : ""}`}
        >
          <button
            type='submit'
            className='flex h-10 w-10 shrink-0 items-center justify-center text-ink-muted hover:text-primary transition-colors lg:pointer-events-none'
            onClick={handleButtonClick}
            aria-label='Search'
          >
            {isLoading ? (
              <TbLoader2 className='h-[18px] w-[18px] animate-spin text-primary' />
            ) : (
              <TbSearch className='h-[18px] w-[18px]' />
            )}
          </button>

          <Input
            ref={inputRef}
            variant='bare'
            type='search'
            placeholder='Search for devices...'
            aria-label='Search devices'
            aria-autocomplete='list'
            aria-expanded={showDropdown && suggestions.length > 0}
            aria-controls={
              showDropdown && suggestions.length > 0
                ? "search-suggestions"
                : undefined
            }
            aria-activedescendant={
              activeIndex >= 0 ? `search-suggestion-${activeIndex}` : undefined
            }
            value={query}
            onChange={handleInputChange}
            onKeyDown={handleKeyDown}
            onBlur={handleBlur}
            onFocus={handleFocus}
            className={`h-10 w-full pr-2 text-sm ${
              isExpanded
                ? "opacity-100"
                : "sr-only lg:not-sr-only lg:opacity-100"
            }`}
            tabIndex={0}
          />
        </label>
      </form>

      {/* 4. The Spotlight Takeover */}
      <GlassPopout
        isOpen={showDropdown && suggestions.length > 0}
        onClose={handleCloseDropdown}
        withOverlay={true}
        // Positioning it right under the bar with a top-origin for the spring animation
        className='top-full left-0 right-0 mt-3 w-full origin-top'
      >
        <ul
          ref={dropdownRef}
          id='search-suggestions'
          aria-label='Search suggestions'
          data-suggestions
          className='max-h-80 w-full overflow-y-auto p-2 hide-scrollbar'
        >
          {suggestions.map((s, i) => (
            <SuggestionItem
              key={s.id}
              s={s}
              index={i}
              activeIndex={activeIndex}
              onSelect={navigateToSearch}
              onHover={setActiveIndex}
            />
          ))}
        </ul>
      </GlassPopout>
    </div>
  )
}

type SuggestionItemProps = {
  s: PublicGetSearchSuggestionsReturns[number]
  index: number
  activeIndex: number
  onSelect: (value: string) => void
  onHover: (index: number) => void
}

function SuggestionItem({
  s,
  index,
  activeIndex,
  onSelect,
  onHover,
}: SuggestionItemProps) {
  const isSelected = index === activeIndex

  const handleMouseDown = useCallback(
    (e: React.MouseEvent) => {
      e.preventDefault()
      onSelect(s.name)
    },
    [onSelect, s.name],
  )

  const handleMouseEnter = useCallback(() => {
    onHover(index)
  }, [onHover, index])

  return (
    <li>
      <button
        type='button'
        id={`search-suggestion-${index}`}
        aria-pressed={isSelected}
        className={`flex w-full cursor-pointer items-center gap-3 rounded-xl px-4 py-3 text-sm transition-colors ${
          isSelected
            ? "bg-primary text-surface shadow-sm"
            : "text-ink hover:bg-surface-variant bg-transparent"
        }`}
        onMouseDown={handleMouseDown}
        onMouseEnter={handleMouseEnter}
      >
        <Image
          src={s.image}
          alt=''
          width={36}
          height={36}
          className='h-9 w-9 shrink-0 rounded-lg object-contain'
        />
        <span className={`font-semibold ${isSelected ? "text-surface" : ""}`}>
          {s.name}
        </span>
      </button>
    </li>
  )
}
