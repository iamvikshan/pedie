import type { ComponentProps } from "react"

type SeparatorProps = ComponentProps<"div"> & {
  orientation?: "horizontal" | "vertical"
}

/** Hairline separator on the `border` token. Decorative by default. */
export function Separator({
  orientation = "horizontal",
  className = "",
  ...props
}: SeparatorProps) {
  return (
    <div
      role='separator'
      aria-orientation={orientation}
      className={`shrink-0 bg-border ${orientation === "horizontal" ? "h-px w-full" : "h-full w-px"} ${className}`}
      {...props}
    />
  )
}
