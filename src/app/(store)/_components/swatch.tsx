"use client"

import { useMemo } from "react"
import { IconCheck } from "@tabler/icons-react"
import { RadioGroupItem } from "@/components/ui/radio-group"
import { cn } from "@utils/cn"

type SwatchProps = {
  value: string
  hex: string
  isLight?: boolean
  checked?: boolean
  disabled?: boolean
  onChange?: () => void
  name?: string
  className?: string
  "aria-label"?: string
}

export function Swatch({
  value,
  hex,
  isLight = false,
  checked,
  disabled,
  onChange,
  className,
  "aria-label": ariaLabel,
}: SwatchProps) {
  const swatchStyle = useMemo(() => ({ backgroundColor: hex }), [hex])

  return (
    <RadioGroupItem
      value={value}
      data-checked={checked ? "" : undefined}
      disabled={disabled}
      onClick={onChange}
      aria-label={ariaLabel ?? `Select color ${value}`}
      className={cn(
        "relative flex h-8 w-8 items-center justify-center rounded-full transition-all duration-200 hover:scale-105",
        "data-checked:scale-110 data-checked:ring-2 data-checked:ring-foreground data-checked:ring-offset-2",
        className,
      )}
    >
      <span
        className={cn(
          "flex size-full items-center justify-center rounded-full border shadow-xs",
          isLight ? "border-border" : "border-black/10",
        )}
        style={swatchStyle}
      >
        <IconCheck
          className={cn(
            "size-4 opacity-0 scale-50 transition-all duration-200 group-data-checked/radio-group-item:opacity-100 group-data-checked/radio-group-item:scale-100",
            isLight ? "text-foreground" : "text-white",
          )}
          strokeWidth={3}
        />
      </span>
    </RadioGroupItem>
  )
}
