import type React from "react"
import { TbLoader2 } from "react-icons/tb"
import { cn } from "@utils/cn"

/**
 * coss ui Spinner (Cal.com design system), icon swapped to `react-icons/tb`
 * per the Pedie icons law (lucide is banned). Structure otherwise verbatim
 * from the coss registry (`@coss/spinner`).
 */
export function Spinner({
  className,
  ...props
}: React.ComponentProps<typeof TbLoader2>): React.ReactElement {
  return (
    <TbLoader2
      aria-label='Loading'
      className={cn("animate-spin", className)}
      role='status'
      {...props}
    />
  )
}
