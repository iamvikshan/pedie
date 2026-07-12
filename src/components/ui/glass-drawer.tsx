"use client"

import { useCallback } from "react"
import { createPortal } from "react-dom"
import { AnimatePresence, motion, type PanInfo } from "motion/react"
import { TbX } from "react-icons/tb"
import { useDismiss } from "@/hooks/useDismiss"
import { Overlay } from "@/components/ui/overlay"
import { springTransition } from "@lib/motion"

type GlassDrawerProps = {
  isOpen: boolean
  onClose: () => void
  side?: "left" | "right" | "bottom"
  header?: React.ReactNode
  footer?: React.ReactNode
  children: React.ReactNode
  dragToDismiss?: boolean
}

/**
 * Standard drawer panel component with liquid glass styling that slides in.
 */
export function GlassDrawer({
  isOpen,
  onClose,
  side = "right",
  header,
  footer,
  children,
  dragToDismiss = false,
}: GlassDrawerProps) {
  const { mounted } = useDismiss({ isOpen, onClose })

  const handleStopPropagation = useCallback((e: React.MouseEvent) => {
    e.stopPropagation()
  }, [])

  const handleDragEnd = useCallback(
    (_event: unknown, info: PanInfo) => {
      if (info.offset.y > 100 || info.velocity.y > 500) {
        onClose()
      }
    },
    [onClose],
  )

  if (!mounted) return null

  const slideVariants = {
    right: { initial: { x: "100%" }, animate: { x: 0 }, exit: { x: "100%" } },
    left: { initial: { x: "-100%" }, animate: { x: 0 }, exit: { x: "-100%" } },
    bottom: { initial: { y: "100%" }, animate: { y: 0 }, exit: { y: "100%" } },
  }

  const layoutClasses = {
    right:
      "fixed bottom-0 right-0 top-0 w-full max-w-md border-l border-border/50 rounded-l-3xl shadow-2xl",
    left: "fixed bottom-0 left-0 top-0 w-full max-w-md border-r border-border/50 rounded-r-3xl shadow-2xl",
    bottom:
      "fixed bottom-0 left-0 right-0 h-auto max-h-[92dvh] w-full border-t border-border/50 rounded-t-3xl shadow-2xl",
  }

  const isBottom = side === "bottom"
  const dragProps =
    isBottom && dragToDismiss
      ? {
          drag: "y" as const,
          dragConstraints: { top: 0 },
          dragElastic: { top: 0, bottom: 0.5 },
          onDragEnd: handleDragEnd,
        }
      : {}

  return createPortal(
    <>
      <Overlay isOpen={isOpen} onClick={onClose} />

      <AnimatePresence>
        {isOpen && (
          <motion.div
            {...slideVariants[side]}
            {...dragProps}
            transition={springTransition}
            className={`${layoutClasses[side]} z-[71] flex flex-col bg-surface`}
            onClick={handleStopPropagation}
          >
            {/* Visual Drag Handle for Bottom Sheet */}
            {isBottom && (
              <div className='mx-auto mt-3 h-1.5 w-12 shrink-0 rounded-full bg-border/80' />
            )}

            {/* Header */}
            <div className='flex shrink-0 items-center justify-between border-b border-border/50 px-6 py-4 bg-surface-variant/10'>
              <div className='flex-1'>{header}</div>

              <button
                onClick={onClose}
                className='ml-4 flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-ink-muted transition-colors hover:bg-surface-variant hover:text-ink active:scale-95'
                aria-label='Close drawer'
              >
                <TbX className='h-5 w-5' />
              </button>
            </div>

            {/* Content area */}
            <div className='custom-scrollbar flex-1 overflow-y-auto px-6 py-6 text-sm text-ink'>
              {children}
            </div>

            {/* Footer */}
            {footer && (
              <div className='shrink-0 border-t border-border/50 bg-surface-variant/30 p-6'>
                {footer}
              </div>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </>,
    document.body,
  )
}
