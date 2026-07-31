"use client"

import { Select as BaseSelect } from "@base-ui/react/select"
import { cn } from "@utils/cn"
import type { ComponentProps } from "react"
import { IconCheck, IconChevronDown } from "@tabler/icons-react"

/**
 * shadcn Select on Base UI, hand-authored on Pedie's semantic tokens.
 *
 * Base UI is the locked headless system for /elpida. Composition mirrors the
 * shadcn docs:
 *
 *   <Select value={v} onValueChange={setV}>
 *     <SelectTrigger><SelectValue placeholder="Pick one" /></SelectTrigger>
 *     <SelectContent>
 *       <SelectItem value="a">A</SelectItem>
 *     </SelectContent>
 *   </Select>
 *
 * `SelectContent` bundles Base UI's Portal/Positioner/Popup so callers only deal
 * with the three parts they care about.
 */
export const Select = BaseSelect.Root
export const SelectGroup = BaseSelect.Group
export const SelectValue = BaseSelect.Value

export function SelectTrigger({
  className,
  children,
  ...props
}: ComponentProps<typeof BaseSelect.Trigger>) {
  return (
    <BaseSelect.Trigger
      data-slot='select-trigger'
      className={cn(
        // w-full max-w-full prevents table columns from blowing out; min-w-36 sets a sensible standalone floor
        "flex h-10 w-full min-w-36 max-w-full items-center justify-between gap-2 rounded-xl border border-border bg-background px-3.5 py-2 text-sm",
        "shadow-xs outline-none transition-[color,box-shadow]",
        // 100% opacity ring to satisfy WCAG AA contrast rules over white/black canvases
        "focus-visible:ring-[3px] focus-visible:ring-ring",
        "disabled:cursor-not-allowed disabled:opacity-50",
        "data-[popup-open]:border-ring",
        className,
      )}
      {...props}
    >
      {/* truncate ensures long strings like 'Pending M-Pesa Verification' clip cleanly with an ellipsis */}
      <span className='truncate'>{children}</span>
      <BaseSelect.Icon className='text-muted-foreground shrink-0'>
        <IconChevronDown className='size-4' />
      </BaseSelect.Icon>
    </BaseSelect.Trigger>
  )
}

export function SelectContent({
  className,
  children,
  sideOffset = 4,
  ...props
}: ComponentProps<typeof BaseSelect.Popup> & { sideOffset?: number }) {
  return (
    <BaseSelect.Portal>
      <BaseSelect.Positioner
        sideOffset={sideOffset}
        alignItemWithTrigger={false}
      >
        <BaseSelect.Popup
          data-slot='select-content'
          className={cn(
            "z-50 max-h-64 min-w-[var(--anchor-width)] overflow-y-auto rounded-xl border border-border bg-popover p-1 text-popover-foreground shadow-md outline-none",
            // Base UI native transitions: smooth 150ms zoom/fade for modern desktop feel
            "transition-[transform,opacity] duration-150 ease-out",
            "data-[starting-style]:scale-95 data-[starting-style]:opacity-0",
            "data-[ending-style]:scale-95 data-[ending-style]:opacity-0",
            className,
          )}
          {...props}
        >
          {children}
        </BaseSelect.Popup>
      </BaseSelect.Positioner>
    </BaseSelect.Portal>
  )
}

export function SelectItem({
  className,
  children,
  ...props
}: ComponentProps<typeof BaseSelect.Item>) {
  return (
    <BaseSelect.Item
      data-slot='select-item'
      className={cn(
        "relative flex w-full cursor-default select-none items-center gap-2 rounded-sm py-1.5 pr-8 pl-2 text-sm outline-none",
        "data-[highlighted]:bg-accent data-[highlighted]:text-accent-foreground",
        "data-[disabled]:pointer-events-none data-[disabled]:opacity-50",
        className,
      )}
      {...props}
    >
      {/* truncate prevents long labels from sliding underneath the absolute indicator checkmark */}
      <BaseSelect.ItemText className='truncate'>{children}</BaseSelect.ItemText>
      <BaseSelect.ItemIndicator className='absolute right-2 flex size-4 items-center justify-center'>
        <IconCheck className='size-4 shrink-0' />
      </BaseSelect.ItemIndicator>
    </BaseSelect.Item>
  )
}

export function SelectLabel({
  className,
  ...props
}: ComponentProps<typeof BaseSelect.GroupLabel>) {
  return (
    <BaseSelect.GroupLabel
      data-slot='select-label'
      className={cn(
        "px-2 py-1.5 text-xs text-muted-foreground font-medium",
        className,
      )}
      {...props}
    />
  )
}

export function SelectSeparator({
  className,
  ...props
}: ComponentProps<typeof BaseSelect.Separator>) {
  return (
    <BaseSelect.Separator
      data-slot='select-separator'
      className={cn("-mx-1 my-1 h-px bg-border", className)}
      {...props}
    />
  )
}
