'use client'

import { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import { AnimatePresence, motion } from 'motion/react'
import { TbX } from 'react-icons/tb'

interface GlassDrawerProps {
  isOpen: boolean
  onClose: () => void
  side?: 'left' | 'right' | 'bottom'
  header?: React.ReactNode
  footer?: React.ReactNode
  children: React.ReactNode
}

export function GlassDrawer({
  isOpen,
  onClose,
  side = 'right',
  header,
  footer,
  children,
}: GlassDrawerProps) {
  const [mounted, setMounted] = useState(false)

  // 1. Safe Portal Mounting (Breaks the synchronous render cycle for ESLint)
  useEffect(() => {
    const timer = setTimeout(() => setMounted(true), 0)
    return () => clearTimeout(timer)
  }, [])

  // 2. Global Scroll Lock & Escape Key
  useEffect(() => {
    if (!isOpen) return

    const originalOverflow = window.getComputedStyle(document.body).overflow
    document.body.style.overflow = 'hidden'

    const handleEscape = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }

    window.addEventListener('keydown', handleEscape)
    return () => {
      document.body.style.overflow = originalOverflow
      window.removeEventListener('keydown', handleEscape)
    }
  }, [isOpen, onClose])

  if (!mounted) return null

  // 3. Directional Physics & Layout Maps
  const slideVariants = {
    right: { initial: { x: '100%' }, animate: { x: 0 }, exit: { x: '100%' } },
    left: { initial: { x: '-100%' }, animate: { x: 0 }, exit: { x: '-100%' } },
    bottom: { initial: { y: '100%' }, animate: { y: 0 }, exit: { y: '100%' } },
  }

  const layoutClasses = {
    right:
      'fixed bottom-0 right-0 top-0 w-full max-w-md border-l border-glass-border',
    left: 'fixed bottom-0 left-0 top-0 w-full max-w-md border-r border-glass-border',
    bottom:
      'fixed bottom-0 left-0 right-0 max-h-[95vh] w-full border-t border-glass-border rounded-t-3xl',
  }

  return createPortal(
    <AnimatePresence>
      {isOpen && (
        <>
          {/* Z-70 Overlay */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.3 }}
            className='fixed inset-0 z-[70] bg-ink/40 backdrop-blur-sm'
            onClick={onClose}
          />

          {/* Z-71 Panel */}
          <motion.div
            {...slideVariants[side]}
            transition={{ type: 'spring', damping: 25, stiffness: 200 }}
            className={`${layoutClasses[side]} z-[71] flex flex-col glass bg-surface/95 shadow-2xl`}
          >
            <div className='flex shrink-0 items-center justify-between border-b border-border/50 px-6 py-4'>
              <div className='flex-1'>{header}</div>

              <button
                onClick={onClose}
                className='ml-4 flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-ink-muted transition-colors hover:bg-surface-variant hover:text-ink active:scale-95'
                aria-label='Close drawer'
              >
                <TbX className='h-5 w-5' />
              </button>
            </div>

            <div className='custom-scrollbar flex-1 overflow-y-auto px-6 py-6'>
              {children}
            </div>

            {footer && (
              <div className='shrink-0 border-t border-border/50 bg-surface-variant/30 p-6 backdrop-blur-md'>
                {footer}
              </div>
            )}
          </motion.div>
        </>
      )}
    </AnimatePresence>,
    document.body
  )
}
