"use client"

import { useState, useCallback } from "react"
import { IconChevronDown } from "@tabler/icons-react"
import { AnimatePresence, motion } from "motion/react"
import { accordionTransition, accordionVariants } from "@lib/motion"
import { Button } from "@/components/ui/button"

type FilterSectionProps = {
  title: string
  defaultOpen?: boolean
  children: React.ReactNode
}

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
      <Button
        variant='ghost'
        onClick={handleToggle}
        className='w-full flex items-center justify-between font-bold text-foreground py-2 h-auto text-left hover:text-primary transition-colors duration-200 px-0 hover:bg-transparent'
        aria-expanded={isOpen}
      >
        <span className='text-sm'>{title}</span>
        <IconChevronDown
          className={`h-4 w-4 text-muted-foreground transition-transform duration-300 ${
            isOpen ? "rotate-180 text-primary" : ""
          }`}
        />
      </Button>
      <AnimatePresence initial={false}>
        {isOpen && (
          <motion.div
            variants={accordionVariants}
            initial='hidden'
            animate='visible'
            exit='exit'
            transition={accordionTransition}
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
