import { useMemo } from "react"
import { Checkbox } from "@components/ui/inputs/checkbox"
import { isLightHex } from "@/lib/data/filters"

type FilterCheckboxProps = {
  label: string
  checked: boolean
  isLoading: boolean
  onChange: () => void
  count?: number
  tintHex?: string | undefined // For the Color filter variants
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
  const boxStyle = useMemo(() => {
    if (!tintHex) return undefined
    return checked
      ? { backgroundColor: tintHex, borderColor: tintHex }
      : { backgroundColor: "transparent", borderColor: "var(--border)" }
  }, [checked, tintHex])

  const checkColor = isColorVariant
    ? isLightColor
      ? "text-ink"
      : "text-on-primary"
    : "text-on-primary"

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
              ? "border-primary bg-primary text-on-primary"
              : "border-border bg-surface group-hover:border-primary/50 text-on-primary"
            : `border-border bg-surface ${checkColor}`
        }`}
      />

      {/* The Label Text */}
      <button
        type='button'
        disabled={isLoading}
        onClick={onChange}
        className={`text-left bg-transparent p-0 border-0 outline-none text-xs cursor-pointer select-none transition-colors ${
          checked
            ? "text-ink font-semibold"
            : "text-ink-muted group-hover:text-ink"
        } ${isColorVariant ? "capitalize" : ""}`}
      >
        {label}
      </button>

      {/* Optional Count Badge */}
      {count !== undefined && (
        <span className='ml-auto font-mono text-[10px] text-ink-muted'>
          ({count})
        </span>
      )}
    </div>
  )
}
