'use client'

import { useState } from 'react'
import { TbChevronDown } from 'react-icons/tb'
import { AnimatePresence, motion } from 'motion/react'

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

  return (
    <div className='border-b border-border/30 pb-3'>
      <button
        type='button'
        onClick={() => {
          setIsOpen(!isOpen)
        }}
        className='w-full flex items-center justify-between font-bold text-ink py-2 text-left hover:text-primary transition-colors duration-200'
        aria-expanded={isOpen}
      >
        <span className='text-sm'>{title}</span>
        <TbChevronDown
          className={`h-4 w-4 text-ink-muted transition-transform duration-300 ${
            isOpen ? 'rotate-180 text-primary' : ''
          }`}
        />
      </button>
      <AnimatePresence initial={false}>
        {isOpen && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.2, ease: 'easeInOut' }}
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
