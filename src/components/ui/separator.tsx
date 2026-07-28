"use client"

import { Separator as SeparatorPrimitive } from "@base-ui/react/separator"
import { cn } from "@utils/cn"
import type { ComponentProps } from "react"

/**
 * shadcn Separator on Base UI (Maia style) — a hairline on the `border` token.
 * Single-part callable primitive. Fills height in vertical orientation, full width in horizontal.
 */
export function Separator({
  className,
  orientation = "horizontal",
  ...props
}: ComponentProps<typeof SeparatorPrimitive>) {
  return (
    <SeparatorPrimitive
      data-slot='separator'
      orientation={orientation}
      className={cn(
        "shrink-0 bg-border",
        orientation === "horizontal" ? "h-px w-full" : "h-full w-px",
        className,
      )}
      {...props}
    />
  )
}
