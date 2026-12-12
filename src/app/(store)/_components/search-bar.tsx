"use client"

import { api } from "@lib/api/client"
import { useRouter } from "next/navigation"
import { useCallback, useRef, useState } from "react"
import type { SyntheticEvent } from "react"
import { IconSearch } from "@tabler/icons-react"
import { useDebouncedCallback } from "use-debounce"
import Image from "next/image"
import { publicGetSearchSuggestionsReturnsSchema } from "@schemas/supazod"
import type { PublicGetSearchSuggestionsReturns } from "@schemas/supazod"
import {
  Autocomplete,
  AutocompleteInput,
  AutocompleteItem,
  AutocompleteList,
  AutocompletePopup,
  AutocompleteStatus,
} from "@components/ui/autocomplete"
import { Spinner } from "@components/ui/spinner"
import { cn } from "@utils/cn"

type Suggestion = PublicGetSearchSuggestionsReturns[number]

type SearchBarProps = {
  defaultExpanded?: boolean
}

/** Below this, suggestions are noise and the request is not worth making. */
const MIN_QUERY = 2

/**
 * What Base UI writes into the input when a suggestion is pressed.
 *
 * REQUIRED, not a nicety. `AutocompleteRoot` hard-codes
 * `fillInputOnItemPress`, so pressing an item feeds it back through
 * `stringifyAsLabel`, which looks for a `label` or `value` key and otherwise
 * falls through to `JSON.stringify`. A `Suggestion` has neither, so without
 * this the search box fills with a JSON blob, which then round-trips through
 * `onValueChange` into `query` and fires a suggestions request for it.
 *
 * Module scope so the prop identity is stable across renders.
 */
const suggestionToName = (item: Suggestion) => item.name

/**
 * Product search.
 *
 * Base UI's Autocomplete owns the combobox: the roving active option, the
 * ArrowUp/ArrowDown/Enter/Escape handling, keeping the active row scrolled into
 * view, the `aria-activedescendant`/`aria-expanded`/`aria-controls` wiring, and
 * the pointer-down-before-blur ordering that lets a click on a suggestion land
 * before the input blurs. That last one is a race, and a race is the kind of
 * thing that works until it doesn't — which is exactly why it is not ours.
 *
 * What stays ours is the part that is actually ours: the debounced server
 * query, the mobile collapse, and where a selection
 * navigates to.
 */
export function SearchBar({ defaultExpanded = false }: SearchBarProps) {
  const [isExpanded, setIsExpanded] = useState(defaultExpanded)
  const [query, setQuery] = useState("")
  const [suggestions, setSuggestions] = useState<Suggestion[]>([])
  const [isLoading, setIsLoading] = useState(false)
  const [failed, setFailed] = useState(false)

  const router = useRouter()
  const inputRef = useRef<HTMLInputElement>(null)

  const fetchSuggestions = useDebouncedCallback(async (q: string) => {
    if (q.length < MIN_QUERY) {
      setSuggestions([])
      setIsLoading(false)
      setFailed(false)
      return
    }

    try {
      const res: Pick<Response, "ok" | "status" | "json"> =
        await api.api.search.suggestions.$get({
          query: { q },
        })
      if (res.ok) {
        setSuggestions(
          publicGetSearchSuggestionsReturnsSchema.parse(await res.json()),
        )
        setFailed(false)
      } else {
        setSuggestions([])
        setFailed(true)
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
      setFailed(true)
    } finally {
      setIsLoading(false)
    }
  }, 300)

  const navigateToSearch = useCallback(
    (searchQuery: string) => {
      const trimmed = searchQuery.trim()
      if (!trimmed) return
      setSuggestions([])
      inputRef.current?.blur()
      router.push(`/search?q=${encodeURIComponent(trimmed)}`)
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

  // Base UI drives the input's value through the Root, so this is the single
  // place text changes — no separate onChange on the input itself.
  const handleValueChange = useCallback(
    (value: string) => {
      setQuery(value)
      setIsLoading(value.length >= MIN_QUERY)
      void fetchSuggestions(value)
    },
    [fetchSuggestions],
  )

  const handleFocus = useCallback(() => {
    setIsExpanded(true)
  }, [])

  // On narrow screens the field is collapsed to an icon, so the first click
  // expands it and focuses rather than falling through to the (still hidden)
  // input. Typed against the INPUT element, which is the control here — there
  // is no separate submit button to hang this off.
  const handleCollapsedClick = useCallback(
    (e: React.MouseEvent<HTMLInputElement>) => {
      if (!isExpanded) {
        e.preventDefault()
        setIsExpanded(true)
        requestAnimationFrame(() => inputRef.current?.focus())
      }
    },
    [isExpanded],
  )

  // Only worth a popup once the query is long enough to have asked the server.
  const showPopup = query.length >= MIN_QUERY

  let status = `${suggestions.length.toString()} result${suggestions.length === 1 ? "" : "s"}`
  if (isLoading) status = "Searching…"
  else if (failed) status = "Could not load suggestions."
  else if (suggestions.length === 0) status = `Nothing matching “${query}”.`

  return (
    // No extra wrapper: Base UI's own input group is already
    // `relative … w-full`, so a div around the form only added a second layer
    // with the same job.
    <form onSubmit={handleSubmit} className='w-full'>
      {/* `filter={null}` because the SERVER already filtered. Left on, Base UI
            would filter the returned rows again by label and hide matches the
            query only reaches through a synonym or a spec. */}
      <Autocomplete
        items={suggestions}
        value={query}
        onValueChange={handleValueChange}
        itemToStringValue={suggestionToName}
        filter={null}
      >
        <AutocompleteInput
          ref={inputRef}
          type='search'
          placeholder='Search for devices...'
          aria-label='Search devices'
          onFocus={handleFocus}
          startAddon={
            isLoading ? (
              <Spinner className='size-4 text-primary' />
            ) : (
              <IconSearch
                className='size-4 text-muted-foreground'
                aria-hidden='true'
              />
            )
          }
          // Height comes from `size`, NOT a className. The class lands on the
          // outer control while the inner input keeps its own height, so an
          // `h-10` here silently did nothing and the field rendered 10px
          // shorter than designed. coss sizes controls on half steps (`lg` is
          // 38px) so a bordered field optically matches a button.
          size='lg'
          className={cn(
            "rounded-full border border-border bg-card/80 backdrop-blur-xl transition-all duration-300",
            /**
             * `w-full` IS ALWAYS PRESENT, and the mobile collapse is expressed
             * as a max-width instead.
             *
             * The wrapping group sizes itself with `not-has-[>*.w-full]:w-fit`
             * (autocomplete.tsx) — a `:has()` matching the literal CLASS STRING
             * on its child, not the child's computed width. Swapping `w-full`
             * out for `w-10` to collapse on mobile therefore also made the
             * group shrink-to-fit on DESKTOP, where the field sat at 246px idle
             * and snapped to 512px on focus inside a form that was always 512.
             * `lg:w-full` cannot rescue it: the selector never sees responsive
             * variants, only the literal token.
             *
             * Capping keeps the literal `w-full` on the child in both states,
             * so the group stays full width and only the painted width changes.
             */
            "w-full",
            isExpanded ? "lg:max-w-lg" : "max-w-10 lg:max-w-lg",
          )}
          onClick={handleCollapsedClick}
        />

        {showPopup && (
          <AutocompletePopup
            aria-busy={isLoading || undefined}
            className='w-(--anchor-width)'
          >
            <AutocompleteStatus>{status}</AutocompleteStatus>
            <AutocompleteList className='max-h-80'>
              {(item: Suggestion) => (
                <SuggestionRow
                  key={item.id}
                  item={item}
                  onSelect={navigateToSearch}
                />
              )}
            </AutocompleteList>
          </AutocompletePopup>
        )}
      </Autocomplete>
    </form>
  )
}

/**
 * One suggestion.
 *
 * Previously a `Button` stretched with `w-full … h-auto`, which tripped both the
 * stretched-button and button-as-container rules and had to re-implement its own
 * selected styling. `AutocompleteItem` is the real listbox option: it carries
 * `data-highlighted` for keyboard and pointer alike, and its `onClick` fires for
 * a pointer press AND for Enter on the highlighted row, so selection needs one
 * handler rather than two paths that can disagree.
 */
function SuggestionRow({
  item,
  onSelect,
}: {
  item: Suggestion
  onSelect: (value: string) => void
}) {
  const handleSelect = useCallback(() => {
    onSelect(item.name)
  }, [onSelect, item.name])

  return (
    <AutocompleteItem
      value={item}
      onClick={handleSelect}
      className='gap-3 rounded-xl px-3 py-2'
    >
      <Image
        src={item.image}
        alt=''
        width={36}
        height={36}
        className='size-9 shrink-0 rounded-lg object-contain'
      />
      <span className='truncate font-semibold'>{item.name}</span>
    </AutocompleteItem>
  )
}
