import { Checkbox } from './checkbox'
import { isLightHex } from '@lib/format/filters' // Update path if needed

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
  const isColorVariant = !!tintHex
  const isLightColor = isColorVariant ? isLightHex(tintHex) : false

  // Standard vs Tinted Styles
  const boxStyle = isColorVariant
    ? checked
      ? { backgroundColor: tintHex, borderColor: tintHex }
      : { backgroundColor: 'transparent', borderColor: 'var(--border)' }
    : {}

  const checkColor = isColorVariant
    ? isLightColor
      ? 'text-ink'
      : 'text-on-primary'
    : 'text-on-primary'

  return (
    <div className='group flex items-center gap-2.5'>
      <Checkbox
        checked={checked}
        onChange={onChange}
        disabled={isLoading}
        isLoading={isLoading}
        boxStyle={boxStyle}
        boxClassName={`shrink-0 transition-all duration-200 shadow-sm ${
          !isColorVariant
            ? checked || isLoading
              ? 'border-primary bg-primary text-on-primary'
              : 'border-border bg-surface group-hover:border-primary/50 text-on-primary'
            : `border-border bg-surface ${checkColor}`
        }`}
      />

      {/* The Label Text */}
      <span
        onClick={!isLoading ? onChange : undefined}
        className={`text-xs cursor-pointer select-none transition-colors ${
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
    </div>
  )
}
