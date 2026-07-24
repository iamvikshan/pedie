"use client"

import { AnimatePresence, motion } from "motion/react"
import { fadeTransition, fadeVariants } from "@lib/motion"

type OverlayProps = {
  isOpen: boolean
  onClick: () => void
  zIndex?: string
}

/**
 * Shared translucent blur backdrop overlay component.
 */
export function Overlay({ isOpen, onClick, zIndex = "z-[70]" }: OverlayProps) {
  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          variants={fadeVariants}
          initial='hidden'
          animate='visible'
          exit='exit'
          transition={fadeTransition}
          onClick={onClick}
          className={`fixed inset-0 bg-black/60 backdrop-blur-md cursor-pointer ${zIndex}`}
          aria-hidden='true'
        />
      )}
    </AnimatePresence>
  )
}
