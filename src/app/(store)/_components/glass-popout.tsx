"use client"

import { AnimatePresence, motion } from "motion/react"
import { createPortal } from "react-dom"
import { useDismiss } from "@/hooks/useDismiss"
import { Overlay } from "@/components/ui/overlay"
import { springTransition } from "@lib/motion"

type GlassPopoutProps = {
  isOpen: boolean
  onClose: () => void
  children: React.ReactNode
  withOverlay?: boolean
  lockScroll?: boolean
  className?: string
}

const POP_INITIAL = { opacity: 0, y: -10, scale: 0.98 }
const POP_ANIMATE = { opacity: 1, y: 0, scale: 1 }
const POP_EXIT = { opacity: 0, y: -10, scale: 0.98 }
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
            initial={POP_INITIAL}
            animate={POP_ANIMATE}
            exit={POP_EXIT}
            transition={springTransition}
            className={`absolute z-[50] overflow-hidden rounded-2xl glass-depth ${className}`}
            style={POINTER_EVENTS_AUTO}
          >
            {children}
          </motion.div>
        )}
      </AnimatePresence>
    </>
  )
}
