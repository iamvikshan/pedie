import { cva, type VariantProps } from "class-variance-authority"
import type { ComponentProps } from "react"
import { cn } from "@utils/cn"

/**
 * Standard shadcn variants plus domain-specific lifecycle tones (success/warning/info).
 * Icons come from `@tabler/icons-react` and are sized by the `[&_svg]` rules.
 *
 * Interactive Ready: Includes focus-visible rings and hover transitions so consuming
 * components can safely pass `badgeVariants()` to `<Link>` or `<button>` filter chips.
 */
export const badgeVariants = cva(
  cn(
    "inline-flex w-fit max-w-full shrink-0 items-center justify-center gap-1 whitespace-nowrap border px-2.5 py-0.5 text-xs font-medium",
    "transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2",
    "[&_svg]:pointer-events-none [&_svg:not([class*='size-'])]:size-3 [&_svg]:shrink-0",
  ),
  {
    variants: {
      variant: {
        default:
          "border-transparent bg-primary text-primary-foreground hover:bg-primary/80",
        secondary:
          "border-transparent bg-secondary text-secondary-foreground hover:bg-secondary/80",
        destructive:
          "border-transparent bg-destructive text-destructive-foreground hover:bg-destructive/80",
        outline:
          "border-border text-foreground hover:bg-accent hover:text-accent-foreground",
        ghost:
          "border-transparent bg-muted text-muted-foreground hover:bg-muted/80",
        // Domain Lifecycle Tones: Uses verified token opacity modifiers (/15 fill, /30 border)
        // to achieve clean, subtle status badges without inventing unmapped *-bg tokens.
        success:
          "border-success/30 bg-success/15 text-success dark:bg-success/20 hover:bg-success/25",
        warning:
          "border-warning/30 bg-warning/15 text-warning dark:bg-warning/20 hover:bg-warning/25",
        info: "border-info/30 bg-info/15 text-info dark:bg-info/20 hover:bg-info/25",
      },
      shape: {
        pill: "rounded-full",
        default: "rounded-lg",
      },
    },
    defaultVariants: { variant: "default", shape: "pill" },
  },
)

export type BadgeProps = ComponentProps<"span"> &
  VariantProps<typeof badgeVariants>

export function Badge({ className, variant, shape, ...props }: BadgeProps) {
  return (
    <span
      data-slot='badge'
      className={cn(badgeVariants({ variant, shape }), className)}
      {...props}
    />
  )
}
