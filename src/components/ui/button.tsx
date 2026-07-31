import { cva, type VariantProps } from "class-variance-authority"
import type { ComponentProps } from "react"
import { IconLoader2 } from "@tabler/icons-react"
import { cn } from "@utils/cn"

/**
 * shadcn Button, hand-authored on Pedie's semantic tokens (standard shadcn token
 * names, themed to our palette in globals.css — never legacy `ink`/`surface`,
 * never raw hex).
 *
 * Conventions (DESIGN.md): buttons size to their content — never `w-full`, never
 * stretched to fill a row; alignment is the parent's job. Labels are terse and
 * imperative ("Save", not "Save to orders"). Icons are first-class, from
 * `@tabler/icons-react`; pass them as children and the `[&_svg]` rules size + space
 * them.
 *
 * For links use `buttonVariants()` on a `next/link` — a link must stay an anchor,
 * not a button with an href.
 */
export const buttonVariants = cva(
  cn(
    "inline-flex shrink-0 items-center justify-center gap-2 whitespace-nowrap text-sm font-medium",
    "outline-none transition-[color,box-shadow,transform] duration-150 ease-out active:scale-[0.98]",
    "focus-visible:ring-[3px] focus-visible:ring-ring",
    "disabled:pointer-events-none disabled:opacity-50",
    "[&_svg]:pointer-events-none [&_svg:not([class*='size-'])]:size-4 [&_svg]:shrink-0",
  ),
  {
    variants: {
      variant: {
        default:
          "bg-primary text-primary-foreground shadow-xs hover:bg-primary/90",
        secondary:
          "bg-secondary text-secondary-foreground shadow-xs hover:bg-secondary/80",
        outline:
          "border border-border bg-background shadow-xs hover:bg-accent hover:text-accent-foreground",
        ghost: "hover:bg-accent hover:text-accent-foreground",
        destructive:
          "bg-destructive text-destructive-foreground shadow-xs hover:bg-destructive/90 focus-visible:ring-destructive/40",
        link: "text-primary underline-offset-4 hover:underline",
      },
      size: {
        default: "h-9 px-4 py-2",
        xs: "h-7 gap-1.5 px-2 text-xs",
        sm: "h-8 gap-1.5 px-3",
        lg: "h-11 px-6 text-base font-semibold",
        icon: "size-9",
        "icon-sm": "size-8",
      },
      shape: {
        default: "rounded-xl",
        pill: "rounded-full",
        square: "rounded-md",
      },
    },
    defaultVariants: { variant: "default", size: "default", shape: "default" },
  },
)

export type ButtonProps = ComponentProps<"button"> &
  VariantProps<typeof buttonVariants> & {
    /** Shows a spinner and disables the button while an action is in flight. */
    loading?: boolean
  }

export function Button({
  className,
  variant,
  size,
  shape,
  loading,
  disabled,
  children,
  ...props
}: ButtonProps) {
  const isDisabled = Boolean(disabled) || Boolean(loading)
  const isIconOnly = size === "icon" || size === "icon-sm"

  return (
    <button
      data-slot='button'
      className={cn(buttonVariants({ variant, size, shape }), className)}
      disabled={isDisabled}
      aria-busy={loading}
      {...props}
    >
      {loading ? (
        <IconLoader2 className='animate-spin shrink-0' aria-hidden='true' />
      ) : null}
      {/* If it's an icon-only button and loading, hide the underlying icon so they don't double-stack */}
      {loading && isIconOnly ? null : children}
    </button>
  )
}
