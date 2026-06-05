'use client'

import { AnimatePresence, motion } from 'motion/react'
import { createPortal } from 'react-dom'
import { usePopupLogic } from '@/hooks/usePopupLogic'
import { Overlay } from '@/components/ui/overlay'
import { springTransition } from '@lib/motion'

interface GlassPopoutProps {
  isOpen: boolean
  onClose: () => void
  children: React.ReactNode
  withOverlay?: boolean
  lockScroll?: boolean
  className?: string
}

/**
 * Standard glassmorphic popover container component.
 */
export function GlassPopout({
  isOpen,
  onClose,
  children,
  withOverlay = false,
  lockScroll = false,
  className = '',
}: GlassPopoutProps) {
  const { mounted } = usePopupLogic({ isOpen, onClose, lockScroll })

  return (
    <>
      {mounted &&
        withOverlay &&
        createPortal(
          <Overlay isOpen={isOpen} onClick={onClose} zIndex='z-[40]' />,
          document.body
        )}

      <AnimatePresence>
        {isOpen && (
          <motion.div
            initial={{ opacity: 0, y: -10, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -10, scale: 0.98 }}
            transition={springTransition}
            className={`absolute z-[50] overflow-hidden rounded-2xl glass-depth ${className}`}
            style={{ pointerEvents: 'auto' }}
          >
            {children}
          </motion.div>
        )}
      </AnimatePresence>
    </>
  )
}
