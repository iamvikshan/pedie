"use client"

import { cva, type VariantProps } from "class-variance-authority"
import type { ComponentProps } from "react"
import { TbLoader2 } from "react-icons/tb"
import { cn } from "@lib/utils/cn"

/**
 * shadcn Button, hand-authored on Pedie's semantic tokens (standard shadcn token
 * names, themed to our palette in globals.css — never legacy `ink`/`surface`,
 * never raw hex).
 *
 * Conventions (DESIGN.md): buttons size to their content — never `w-full`, never
 * stretched to fill a row; alignment is the parent's job. Labels are terse and
 * imperative ("Save", not "Save to orders"). Icons are first-class, from
 * `react-icons/tb`; pass them as children and the `[&_svg]` rules size + space
 * them.
 *
 * For links use `buttonVariants()` on a `next/link` — a link must stay an anchor,
 * not a button with an href.
 */
export const buttonVariants = cva(
  cn(
    "inline-flex shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-md text-sm font-medium",
    "outline-none transition-[color,box-shadow] focus-visible:ring-[3px] focus-visible:ring-ring/50",
    "disabled:pointer-events-none disabled:opacity-50",
    "[&_svg]:pointer-events-none [&_svg]:size-4 [&_svg]:shrink-0",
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
        default: "h-9 px-4 py-2 has-[>svg]:px-3",
        xs: "h-7 gap-1.5 rounded-md px-2 text-xs has-[>svg]:px-1.5",
        sm: "h-8 gap-1.5 rounded-md px-3 has-[>svg]:px-2.5",
        lg: "h-10 rounded-md px-6 has-[>svg]:px-4",
        icon: "size-9",
        "icon-sm": "size-8",
      },
    },
    defaultVariants: { variant: "default", size: "default" },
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
  loading,
  disabled,
  children,
  ...props
}: ButtonProps) {
  return (
    <button
      data-slot='button'
      className={cn(buttonVariants({ variant, size }), className)}
      disabled={disabled ?? loading}
      {...props}
    >
      {loading ? <TbLoader2 className='animate-spin' /> : null}
      {children}
    </button>
  )
}
