import { Separator as SeparatorPrimitive } from "@base-ui/react/separator"
import type React from "react"
import { cn } from "@utils/cn"

/**
 * coss ui Separator (Cal.com design system) on `@base-ui/react` — a hairline on
 * the `border` token. Structure adopted verbatim from the coss registry
 * (`@coss/separator`); only formatting and the `cn` alias differ. Horizontal
 * fills width; vertical self-stretches unless an explicit height class is set.
 */
export function Separator({
  className,
  orientation = "horizontal",
  ...props
}: SeparatorPrimitive.Props): React.ReactElement {
  return (
    <SeparatorPrimitive
      className={cn(
        "shrink-0 bg-border data-[orientation=horizontal]:h-px data-[orientation=horizontal]:w-full data-[orientation=vertical]:w-px data-[orientation=vertical]:not-[[class^='h-']]:not-[[class*='_h-']]:self-stretch",
        className,
      )}
      data-slot='separator'
      orientation={orientation}
      {...props}
    />
  )
}

export { SeparatorPrimitive }
