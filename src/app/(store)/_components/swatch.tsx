"use client"

import { useMemo } from "react"
import { IconCheck } from "@tabler/icons-react"
import { Label } from "@/components/ui/label"
import { Radio } from "@/components/ui/radio-group"
import { cn } from "@utils/cn"

type SwatchProps = {
  value: string
  hex: string
  isLight?: boolean
  disabled?: boolean
  name?: string
  className?: string
  "aria-label"?: string
}

export function Swatch({
  value,
  hex,
  isLight = false,
  disabled,
  className,
  "aria-label": ariaLabel,
}: SwatchProps) {
  const swatchStyle = useMemo(() => ({ backgroundColor: hex }), [hex])

  return (
    <Label
      aria-label={ariaLabel ?? `Select color ${value}`}
      data-disabled={disabled ? "" : undefined}
      className={cn(
        // `group` so the checkmark can react to the nested Radio's state.
        "group relative flex size-8 cursor-pointer items-center justify-center rounded-full transition-all duration-200 hover:scale-105",
        // Selected ring comes from the Radio via :has(), the same card pattern
        // the condition and storage chips use.
        "has-data-checked:scale-110 has-data-checked:ring-2 has-data-checked:ring-foreground has-data-checked:ring-offset-2",
        "data-disabled:cursor-not-allowed data-disabled:opacity-64",
        className,
      )}
    >
      <Radio value={value} disabled={disabled} className='sr-only' />
      <span
        className={cn(
          "flex size-full items-center justify-center rounded-full border shadow-xs",
          isLight ? "border-border" : "border-black/10",
        )}
        style={swatchStyle}
      >
        <IconCheck
          className={cn(
            "size-4 scale-50 opacity-0 transition-all duration-200 group-has-data-checked:scale-100 group-has-data-checked:opacity-100",
            isLight ? "text-foreground" : "text-white",
          )}
          strokeWidth={3}
        />
      </span>
    </Label>
  )
}
