import { Input as InputPrimitive } from "@base-ui/react/input"
import { cn } from "@utils/cn"
import * as React from "react"

const SIZE_MAP = {
  sm: "h-8 px-2.5 text-xs",
  default: "h-10 px-3.5 text-sm",
  md: "h-10 px-3.5 text-sm",
  lg: "h-11 px-4 text-base",
} as const

type InputSize = keyof typeof SIZE_MAP

export type InputProps = Omit<React.ComponentProps<"input">, "size"> & {
  size?: InputSize | number | undefined
}

function Input({ className, type, size = "default", ...props }: InputProps) {
  const sizeClasses =
    typeof size === "string" && size in SIZE_MAP
      ? SIZE_MAP[size as InputSize]
      : "h-10 px-3.5 text-sm"

  const htmlSize = typeof size === "number" ? size : undefined

  return (
    <InputPrimitive
      type={type}
      size={htmlSize}
      data-slot='input'
      className={cn(
        "w-full min-w-0 rounded-xl border border-border bg-background shadow-xs outline-none transition-[color,box-shadow]",
        sizeClasses,
        "file:inline-flex file:h-7 file:border-0 file:bg-transparent file:text-sm file:font-medium file:text-foreground",
        "placeholder:text-muted-foreground",
        "focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring",
        "disabled:pointer-events-none disabled:cursor-not-allowed disabled:opacity-50",
        "aria-invalid:border-destructive aria-invalid:ring-[3px] aria-invalid:ring-destructive/30",
        className,
      )}
      {...props}
    />
  )
}

export { Input }
