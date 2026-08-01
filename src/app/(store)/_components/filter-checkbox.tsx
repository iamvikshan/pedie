import { useMemo } from "react"
import { Checkbox } from "@/components/ui/checkbox"
import { Button } from "@/components/ui/button"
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

  const boxStyle = useMemo(() => {
    if (!tintHex) return undefined
    return checked
      ? { backgroundColor: tintHex, borderColor: tintHex }
      : { backgroundColor: "transparent", borderColor: "var(--color-border)" }
  }, [checked, tintHex])

  return (
    <div className='group flex items-center gap-2.5'>
      <Checkbox
        checked={checked}
        onCheckedChange={onChange}
        disabled={isLoading}
        style={boxStyle}
        className={
          isColorVariant && isLightColor ? "text-foreground" : undefined
        }
      />

      {/* The Label Text */}
      <Button
        variant='ghost'
        size='sm'
        disabled={isLoading}
        onClick={onChange}
        className={`h-auto p-0 border-0 outline-none text-xs select-none transition-colors hover:bg-transparent ${
          checked
            ? "text-foreground font-semibold"
            : "text-muted-foreground group-hover:text-foreground"
        } ${isColorVariant ? "capitalize" : ""}`}
      >
        {label}
      </Button>

      {/* Optional Count Badge */}
      {count !== undefined && (
        <span className='ml-auto font-mono text-[10px] text-muted-foreground'>
          ({count})
        </span>
      )}
    </div>
  )
}
