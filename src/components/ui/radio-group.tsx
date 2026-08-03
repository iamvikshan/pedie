"use client"

import { Radio as RadioPrimitive } from "@base-ui/react/radio"
import { RadioGroup as RadioGroupPrimitive } from "@base-ui/react/radio-group"
import type React from "react"
import { cn } from "@utils/cn"

export function RadioGroup({
  className,
  ...props
}: RadioGroupPrimitive.Props): React.ReactElement {
  return (
    <RadioGroupPrimitive
      className={cn("flex flex-col gap-3", className)}
      data-slot='radio-group'
      {...props}
    />
  )
}

/**
 * pedie: `visuallyHidden` — RE-APPLY AFTER ANY `shadcn add @coss/radio-group`.
 * Every card-shaped radio depends on it (colour swatches, condition and storage
 * chips, the PDP offer track); losing it silently reintroduces the layout bug
 * below. See openwiki/architecture/shadcn-migration.md §Adopting a primitive.
 *
 * It REPLACES the visible geometry rather than layering over it. The obvious
 * spelling — `<Radio className='sr-only' />` — does not work and fails
 * silently: `sr-only` and this root's own `relative` + `size-4.5` are separate
 * utilities of equal specificity, so which wins is Tailwind's emission order,
 * and the root's win. The control stays `position: relative` at 18px and keeps
 * its place in the layout. It is invisible, so nothing looks broken, but it
 * takes 18px out of whatever card wraps it — in a 32px colour swatch that
 * squeezed the colour itself into a 20px strip, and shipped.
 *
 * Card-shaped radios draw their selected state with `:has(...[data-checked])`
 * on the wrapping Label, so the control needs to be reachable and announced but
 * never seen. That is what this is for.
 */
export function Radio({
  className,
  visuallyHidden = false,
  ...props
}: RadioPrimitive.Root.Props & {
  visuallyHidden?: boolean
}): React.ReactElement {
  if (visuallyHidden) {
    return (
      <RadioPrimitive.Root
        className={cn(
          "absolute size-px overflow-hidden whitespace-nowrap border-0 p-0 [clip-path:inset(50%)]",
          className,
        )}
        data-slot='radio'
        {...props}
      />
    )
  }

  return (
    <RadioPrimitive.Root
      className={cn(
        "relative inline-flex size-4.5 shrink-0 items-center justify-center rounded-full border border-input bg-background not-dark:bg-clip-padding shadow-xs/5 outline-none transition-shadow before:pointer-events-none before:absolute before:inset-0 before:rounded-full not-data-disabled:not-data-checked:not-aria-invalid:before:shadow-[0_1px_--theme(--color-black/4%)] focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-1 focus-visible:ring-offset-background aria-invalid:border-destructive/36 focus-visible:aria-invalid:border-destructive/64 focus-visible:aria-invalid:ring-destructive/48 data-disabled:cursor-not-allowed data-disabled:opacity-64 sm:size-4 dark:not-data-checked:bg-input/32 dark:aria-invalid:ring-destructive/24 dark:not-data-disabled:not-data-checked:not-aria-invalid:before:shadow-[0_-1px_--theme(--color-white/6%)] [[data-disabled],[data-checked],[aria-invalid]]:shadow-none",
        className,
      )}
      data-slot='radio'
      {...props}
    >
      <RadioPrimitive.Indicator
        className='absolute -inset-px flex size-4.5 items-center justify-center rounded-full before:size-2 before:rounded-full before:bg-primary-foreground data-unchecked:hidden data-checked:bg-primary sm:size-4 sm:before:size-1.5'
        data-slot='radio-indicator'
      />
    </RadioPrimitive.Root>
  )
}

export { RadioGroupPrimitive, RadioPrimitive, Radio as RadioGroupItem }
