"use client"

import { useRouter } from "next/navigation"
import { useCallback, useEffect, useRef, useState } from "react"
import type { SyntheticEvent } from "react"
import { TbSearch, TbLoader2 } from "react-icons/tb"
import { useDebouncedCallback } from "use-debounce"
import Image from "next/image"
import { Popover, PopoverPopup } from "@components/ui/popover"
import { publicGetSearchSuggestionsReturnsSchema } from "@schemas/supazod"
import type { PublicGetSearchSuggestionsReturns } from "@schemas/supazod"
import {
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupInput,
} from "@/components/ui/input-group"
import { Button } from "@/components/ui/button"
import { cn } from "@utils/cn"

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
      console.error({
        error,
        context: {
          function: "SearchBar.fetchSuggestions",
          query: q,
          condition: "fetch suggestions error",
        },
      })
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
  const handlePopoverOpenChange = useCallback(
    (open: boolean) => {
      if (!open) handleCloseDropdown()
    },
    [handleCloseDropdown],
  )

  return (
    <div
      className={cn(
        "relative flex w-full items-center transition-all",
        showDropdown && "z-50",
      )}
    >
      <form onSubmit={handleSubmit} className='w-full'>
        <InputGroup
          className={cn(
            "overflow-hidden glass-search transition-all duration-300 h-10 rounded-full border border-border bg-card/80",
            isExpanded ? "w-full" : "w-10 lg:w-full lg:max-w-lg",
            showDropdown && "shadow-lg",
          )}
        >
          <InputGroupAddon align='inline-start' className='pl-3 pr-1'>
            <InputGroupButton
              type='submit'
              variant='ghost'
              size='icon-xs'
              onClick={handleButtonClick}
              aria-label='Search'
              className='text-muted-foreground hover:text-primary transition-colors lg:pointer-events-none'
            >
              {isLoading ? (
                <TbLoader2 className='size-4 animate-spin text-primary' />
              ) : (
                <TbSearch className='size-4' />
              )}
            </InputGroupButton>
          </InputGroupAddon>
          <InputGroupInput
            ref={inputRef}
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
            className={cn(
              "pr-2",
              isExpanded
                ? "opacity-100"
                : "sr-only lg:not-sr-only lg:opacity-100",
            )}
            tabIndex={0}
          />
        </InputGroup>
      </form>

      <Popover
        open={showDropdown && suggestions.length > 0}
        onOpenChange={handlePopoverOpenChange}
      >
        <PopoverPopup
          side='bottom'
          align='center'
          sideOffset={12}
          className='w-full origin-top'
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
        </PopoverPopup>
      </Popover>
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
      <Button
        type='button'
        variant='ghost'
        id={`search-suggestion-${index}`}
        aria-pressed={isSelected}
        className={cn(
          "flex w-full cursor-pointer items-center justify-start gap-3 rounded-xl px-4 py-3 text-sm transition-colors border-0 h-auto font-normal",
          isSelected
            ? "bg-primary text-primary-foreground shadow-xs"
            : "text-foreground hover:bg-muted bg-transparent",
        )}
        onMouseDown={handleMouseDown}
        onMouseEnter={handleMouseEnter}
      >
        <Image
          src={s.image}
          alt=''
          width={36}
          height={36}
          className='size-9 shrink-0 rounded-lg object-contain'
        />
        <span
          className={cn(
            "font-semibold truncate",
            isSelected ? "text-primary-foreground" : "text-foreground",
          )}
        >
          {s.name}
        </span>
      </Button>
    </li>
  )
}
