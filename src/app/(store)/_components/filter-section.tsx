"use client"

import { useState, useCallback } from "react"
import { TbChevronDown } from "react-icons/tb"
import { AnimatePresence, motion } from "motion/react"

type FilterSectionProps = {
  title: string
  defaultOpen?: boolean
  children: React.ReactNode
}

const HEIGHT_FADE_INITIAL = { height: 0, opacity: 0 }
const HEIGHT_FADE_ANIMATE = { height: "auto", opacity: 1 }
const HEIGHT_FADE_EXIT = { height: 0, opacity: 0 }
const HEIGHT_FADE_TRANSITION = { duration: 0.2, ease: "easeInOut" as const }

export function FilterSection({
  title,
  defaultOpen = false,
  children,
}: FilterSectionProps) {
  const [isOpen, setIsOpen] = useState(defaultOpen)

  const handleToggle = useCallback(() => {
    setIsOpen(prev => !prev)
  }, [])

  return (
    <div className='border-b border-border/30 pb-3'>
      <button
        type='button'
        onClick={handleToggle}
        className='w-full flex items-center justify-between font-bold text-ink py-2 text-left hover:text-primary transition-colors duration-200'
        aria-expanded={isOpen}
      >
        <span className='text-sm'>{title}</span>
        <TbChevronDown
          className={`h-4 w-4 text-ink-muted transition-transform duration-300 ${
            isOpen ? "rotate-180 text-primary" : ""
          }`}
        />
      </button>
      <AnimatePresence initial={false}>
        {isOpen && (
          <motion.div
            initial={HEIGHT_FADE_INITIAL}
            animate={HEIGHT_FADE_ANIMATE}
            exit={HEIGHT_FADE_EXIT}
            transition={HEIGHT_FADE_TRANSITION}
            className='overflow-hidden'
          >
            {/* The children prop is where we will inject our checkboxes/swatches */}
            {children}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}
