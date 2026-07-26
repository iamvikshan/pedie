import { cva, type VariantProps } from "class-variance-authority"
import type { ComponentProps } from "react"
import { cn } from "@lib/utils/cn"

/**
 * shadcn Badge, hand-authored on Pedie's semantic tokens. Status/label pill.
 *
 * Standard shadcn variants only (default/secondary/destructive/outline/ghost) —
 * semantic meaning is the caller's job (see `OrderStatusBadge`, which maps the
 * order lifecycle onto these). Icons come from `react-icons/tb` and are sized by
 * the `[&_svg]` rules.
 */
export const badgeVariants = cva(
  cn(
    "inline-flex w-fit shrink-0 items-center justify-center gap-1 whitespace-nowrap rounded-md border px-2 py-0.5 text-xs font-medium",
    "[&_svg]:pointer-events-none [&_svg]:size-3 [&_svg]:shrink-0",
  ),
  {
    variants: {
      variant: {
        default: "border-transparent bg-primary text-primary-foreground",
        secondary: "border-transparent bg-secondary text-secondary-foreground",
        destructive:
          "border-transparent bg-destructive text-destructive-foreground",
        outline: "border-border text-foreground",
        ghost: "border-transparent bg-muted text-muted-foreground",
        // Semantic status tones. Beyond stock shadcn, but our domain (order and
        // payment lifecycles) needs them, and they resolve to the same token
        // contract — extend the primitive rather than re-styling at call sites.
        success: "border-transparent bg-success-bg text-success",
        warning: "border-transparent bg-warning-bg text-warning",
        info: "border-transparent bg-info-bg text-info",
      },
    },
    defaultVariants: { variant: "default" },
  },
)

export type BadgeProps = ComponentProps<"span"> &
  VariantProps<typeof badgeVariants>

export function Badge({ className, variant, ...props }: BadgeProps) {
  return (
    <span
      data-slot='badge'
      className={cn(badgeVariants({ variant }), className)}
      {...props}
    />
  )
}
