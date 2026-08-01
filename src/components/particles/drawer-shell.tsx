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
 * WAS `components/ui/glass-drawer.tsx`, and was neither glass nor a primitive.
 * It hand-rolled the whole overlay: `createPortal`, its own `Overlay`, an
 * `AnimatePresence` slide, a bespoke `useDismiss`, and a `motion` drag handler
 * that re-implemented swipe-to-dismiss by measuring `PanInfo.offset.y > 100`.
 * Most importantly it had NO FOCUS TRAP — opening the bag left keyboard focus
 * loose behind the overlay, and nothing sent it back on close.
 *
 * Base UI's Drawer brings the portal, backdrop, focus trap and restore, escape
 * and outside-press dismissal, and native swipe whose direction follows the
 * position. What is left here is the shape our call sites want: a controlled
 * `isOpen`/`onClose` pair, plus header/footer slots.
 *
 * THE OUTLINE IS GONE ON PURPOSE. The old panel drew `border-l`/`border-t` in
 * `border-border/50` along its full length, which against the backdrop read as
 * an outline drawn around the sheet rather than an edge. Separation now comes
 * from the popover elevation token and the shadow, which is what the dark ramp
 * was rebuilt for. The glass material is not reproduced here either: it belongs
 * to floating chrome (the PillDock particle), not to a full-height panel.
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
