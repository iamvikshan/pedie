'use client'

import { TbCheck, TbLoader2 } from 'react-icons/tb'

interface FilterCheckboxProps {
  label: string
  checked: boolean
  isLoading: boolean
  onChange: () => void
  count?: number
  tintHex?: string // For the Color filter variants
}

export function FilterCheckbox({
  label,
  checked,
  isLoading,
  onChange,
  count,
  tintHex,
}: FilterCheckboxProps) {
  // Logic for the color-tinted variations
  const isColorVariant = !!tintHex
  const isLightColor = isColorVariant
    ? ['#ffffff', '#f5e6d3', '#f3e5ab', '#f4c430', '#d1d1d1'].includes(
        tintHex.toLowerCase()
      )
    : false

  // Standard vs Tinted Styles
  const boxStyle = isColorVariant
    ? checked
      ? { backgroundColor: tintHex, borderColor: tintHex }
      : { backgroundColor: 'transparent', borderColor: 'var(--border)' }
    : {}

  const checkColor = isColorVariant
    ? isLightColor
      ? 'text-ink'
      : 'text-white'
    : 'text-white'

  return (
    <label className='group flex cursor-pointer items-center gap-2.5'>
      <input
        type='checkbox'
        className='peer sr-only'
        checked={checked}
        onChange={onChange}
        disabled={isLoading}
      />

      {/* The Interactive Box */}
      <div
        className={`relative flex h-5 w-5 shrink-0 items-center justify-center rounded-[4px] border-2 transition-all duration-200 peer-focus-visible:ring-2 peer-focus-visible:ring-primary/20 shadow-sm ${
          !isColorVariant
            ? checked || isLoading
              ? 'border-primary bg-primary'
              : 'border-border bg-surface group-hover:border-primary/50'
            : 'border-border bg-surface'
        }`}
        style={boxStyle}
      >
        {/* State 1: Loading Spinner */}
        <TbLoader2
          className={`absolute h-3.5 w-3.5 animate-spin transition-all duration-200 ${
            isLoading ? 'opacity-100 scale-100' : 'opacity-0 scale-50'
          } ${!isColorVariant ? 'text-white' : checkColor}`}
          strokeWidth={3}
        />

        {/* State 2: Solid Checkmark */}
        <TbCheck
          className={`absolute h-3.5 w-3.5 transition-all duration-200 ${
            checked && !isLoading
              ? 'opacity-100 scale-100'
              : 'opacity-0 scale-50'
          } ${!isColorVariant ? 'text-white' : checkColor}`}
          strokeWidth={3}
        />
      </div>

      {/* The Label Text */}
      <span
        className={`text-xs transition-colors ${
          checked
            ? 'text-ink font-semibold'
            : 'text-ink-muted group-hover:text-ink'
        } ${isColorVariant ? 'capitalize' : ''}`}
      >
        {label}
      </span>

      {/* Optional Count Badge */}
      {count !== undefined && (
        <span className='ml-auto font-mono text-[10px] text-ink-muted'>
          ({count})
        </span>
      )}
    </label>
  )
}
