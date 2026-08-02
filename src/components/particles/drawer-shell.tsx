"use client"

import { useCallback } from "react"
import {
  Drawer,
  DrawerFooter,
  DrawerHeader,
  DrawerPopup,
  DrawerTitle,
} from "@components/ui/drawer"

type DrawerShellProps = {
  isOpen: boolean
  onClose: () => void
  side?: "left" | "right" | "bottom"
  header?: React.ReactNode
  footer?: React.ReactNode
  children: React.ReactNode
}

/**
 * The shared side/bottom sheet: bag, mobile nav, catalogue filters.
 *
 * Base UI's Drawer owns the hard parts — the portal, the backdrop, the focus
 * trap and its restore on close, escape and outside-press dismissal, and native
 * swipe whose direction follows the position. That list is the reason to depend
 * on it: a hand-rolled overlay reliably ships without the focus trap, which
 * leaves keyboard focus loose behind the sheet and never sends it back.
 *
 * What this adds is the shape our call sites want: a controlled
 * `isOpen`/`onClose` pair, plus header and footer slots.
 *
 * NO BORDER ON THE PANEL EDGE, deliberately. A `border-l`/`border-t` run along
 * the full length reads against the backdrop as an outline drawn around the
 * sheet rather than an edge of it. Separation comes from the popover elevation
 * token and the shadow, which is what the dark ramp exists to provide. Glass is
 * not reproduced here either: it belongs to chrome that floats over content,
 * not to a full-height panel.
 */
export function DrawerShell({
  isOpen,
  onClose,
  side = "right",
  header,
  footer,
  children,
}: DrawerShellProps) {
  const handleOpenChange = useCallback(
    (open: boolean) => {
      if (!open) onClose()
    },
    [onClose],
  )

  return (
    <Drawer open={isOpen} onOpenChange={handleOpenChange} position={side}>
      {/* `showBar` only on the bottom sheet: the grab bar is the affordance for
          a vertical swipe, and it reads as decoration on a side panel. */}
      <DrawerPopup showBar={side === "bottom"} showCloseButton>
        {header !== undefined && (
          <DrawerHeader>
            {/* Rendered as a <div> because callers pass their own heading (an
                h2, or the Logo). It still supplies the dialog's accessible name
                — without a Title the sheet announces as an unnamed dialog. */}
            <DrawerTitle render={<div />}>{header}</DrawerTitle>
          </DrawerHeader>
        )}

        <div className='min-h-0 flex-1 overflow-y-auto px-6 pb-6 text-sm text-foreground'>
          {children}
        </div>

        {footer !== undefined && <DrawerFooter>{footer}</DrawerFooter>}
      </DrawerPopup>
    </Drawer>
  )
}
