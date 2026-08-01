"use client"

import { AnimatePresence, motion } from "motion/react"
import { createPortal } from "react-dom"
import { useDismiss } from "@/hooks/useDismiss"
import { Overlay } from "@/components/ui/overlay"
import { popoverVariants, springTransition } from "@lib/motion"

type GlassPopoutProps = {
  isOpen: boolean
  onClose: () => void
  children: React.ReactNode
  withOverlay?: boolean
  lockScroll?: boolean
  className?: string
}

const POINTER_EVENTS_AUTO = { pointerEvents: "auto" as const }

/**
 * Standard glassmorphic popover container component.
 */
export function GlassPopout({
  isOpen,
  onClose,
  children,
  withOverlay = false,
  lockScroll = false,
  className = "",
}: GlassPopoutProps) {
  const { mounted } = useDismiss({ isOpen, onClose, lockScroll })

  return (
    <>
      {mounted &&
        withOverlay &&
        createPortal(
          <Overlay isOpen={isOpen} onClick={onClose} zIndex='z-[40]' />,
          document.body,
        )}

      <AnimatePresence>
        {isOpen && (
          <motion.div
            variants={popoverVariants}
            initial='hidden'
            animate='visible'
            exit='exit'
            transition={springTransition}
            className={`absolute z-[50] overflow-hidden rounded-2xl glass shadow-lg ${className}`}
            style={POINTER_EVENTS_AUTO}
          >
            {children}
          </motion.div>
        )}
      </AnimatePresence>
    </>
  )
}
