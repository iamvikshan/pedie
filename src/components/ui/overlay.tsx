'use client'

import { AnimatePresence, motion } from 'motion/react'

interface OverlayProps {
  isOpen: boolean
  onClick: () => void
  zIndex?: string
}

/**
 * Shared translucent blur backdrop overlay component.
 */
export function Overlay({ isOpen, onClick, zIndex = 'z-[70]' }: OverlayProps) {
  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.2 }}
          onClick={onClick}
          className={`fixed inset-0 bg-ink/80 backdrop-blur-md cursor-pointer ${zIndex}`}
          aria-hidden='true'
        />
      )}
    </AnimatePresence>
  )
}
