"use client"

import * as React from "react"
import { TbLoader2, TbSearch, TbX } from "react-icons/tb"
import { Input, type InputProps } from "./field"

type SearchFieldSize = "sm" | "md"

export type SearchFieldProps = {
  /** Swaps the leading search icon for a spinner while results load. */
  isLoading?: boolean
  /** When set, a trailing clear (✕) button appears once `value` is non-empty. */
  onClear?: () => void
  clearLabel?: string
  /**
   * Override the leading slot (defaults to the search icon / loading spinner).
   * The storefront search injects its submit/expand button here.
   */
  leading?: React.ReactNode
  /** Extra trailing content rendered before the clear button. */
  trailing?: React.ReactNode
  /** Drop the default bordered-surface chrome so `containerClassName` owns it. */
  unstyled?: boolean
  /** Extra classes for the pill shell (width, glass, shadow…) — always appended. */
  containerClassName?: string
  /** Pill height + text size. */
  fieldSize?: SearchFieldSize
} & Omit<InputProps, "size">

const SIZES: Record<
  SearchFieldSize,
  { pill: string; text: string; icon: string }
> = {
  sm: { pill: "h-9", text: "text-xs", icon: "h-4 w-4" },
  md: { pill: "h-10", text: "text-sm", icon: "h-[18px] w-[18px]" },
}

/**
 * Search input primitive: a pill shell that owns the border/background/focus
 * ring, a leading search affordance (icon, or a spinner while `isLoading`), the
 * chrome-less `Input` (`variant="bare"`) composed inside so there is no doubled
 * border, and an optional trailing clear button. Consumers stay thin shells —
 * they own only their own state (suggestions, debounce, pending) and pass input
 * props straight through. The ref forwards to the underlying input.
 */
export const SearchField = React.forwardRef<HTMLInputElement, SearchFieldProps>(
  (
    {
      isLoading = false,
      onClear,
      clearLabel = "Clear search",
      leading,
      trailing,
      unstyled = false,
      containerClassName = "",
      fieldSize = "md",
      className = "",
      value,
      ...inputProps
    },
    ref,
  ) => {
    const s = SIZES[fieldSize]
    const hasValue =
      value != null &&
      (Array.isArray(value)
        ? value.length > 0
        : String(value).trim().length > 0)

    const chrome = unstyled
      ? ""
      : "border border-border bg-surface focus-within:ring-2 focus-within:ring-primary/40"

    return (
      <label
        className={`group flex cursor-text items-center rounded-full transition-colors ${s.pill} ${chrome} ${containerClassName}`.trim()}
      >
        {leading !== undefined ? (
          leading
        ) : (
          <span className='flex shrink-0 items-center pl-3 text-ink-muted'>
            {isLoading ? (
              <TbLoader2
                className={`${s.icon} animate-spin text-primary`}
                aria-hidden='true'
              />
            ) : (
              <TbSearch className={s.icon} aria-hidden='true' />
            )}
          </span>
        )}

        <Input
          ref={ref}
          variant='bare'
          value={value}
          className={`h-full min-w-0 px-2 ${s.text} ${className}`.trim()}
          {...inputProps}
        />

        {trailing}

        {onClear && hasValue ? (
          <button
            type='button'
            onClick={onClear}
            aria-label={clearLabel}
            className='mr-2 flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-ink-muted transition-colors hover:bg-surface-variant hover:text-ink'
          >
            <TbX className='h-4 w-4' aria-hidden='true' />
          </button>
        ) : null}
      </label>
    )
  },
)

SearchField.displayName = "SearchField"
