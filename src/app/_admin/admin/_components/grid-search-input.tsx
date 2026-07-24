import React from "react"
import { TbSearch } from "react-icons/tb"
import { Input } from "@components/ui/inputs/field"

type GridSearchInputProps = {
  value: string
  onChange: (value: string) => void
  placeholder?: string
  isPending?: boolean
}

/**
 * Reusable stylized search bar with built-in search icon and pending state spinner.
 */
export function GridSearchInput({
  value,
  onChange,
  placeholder = "Search...",
  isPending = false,
}: GridSearchInputProps) {
  return (
    <div className='relative max-w-sm w-full'>
      <TbSearch className='absolute top-1/2 left-3 size-4 -translate-y-1/2 text-ink-muted' />
      <Input
        type='text'
        value={value}
        onChange={e => {
          onChange(e.target.value)
        }}
        placeholder={placeholder}
        aria-label={placeholder}
        className='w-full rounded-full border border-border bg-surface py-1.5 pr-3 pl-9 text-xs text-ink outline-none placeholder:text-ink-muted focus:border-primary'
      />
      {isPending && (
        <div className='absolute top-1/2 right-3 size-3 -translate-y-1/2 animate-spin rounded-full border border-primary border-t-transparent' />
      )}
    </div>
  )
}
