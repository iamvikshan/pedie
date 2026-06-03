'use client'

import { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import { AnimatePresence, motion } from 'motion/react'
import { TbX } from 'react-icons/tb'

interface GlassModalProps {
  isOpen: boolean
  onClose: () => void
  size?: 'sm' | 'md' | 'lg' | 'xl' | '2xl' | '3xl' | '4xl' | '5xl'
  title?: React.ReactNode
  children: React.ReactNode
}

export function GlassModal({
  isOpen,
  onClose,
  size = '2xl',
  title,
  children,
}: GlassModalProps) {
  const [mounted, setMounted] = useState(false)

  // 1. Safe Portal Mounting (Prevents hydration mismatch)
  useEffect(() => {
    const timer = setTimeout(() => setMounted(true), 0)
    return () => clearTimeout(timer)
  }, [])

  // 2. Scroll Lock & Escape Key Listeners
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

  const sizeClasses = {
    sm: 'max-w-sm',
    md: 'max-w-md',
    lg: 'max-w-lg',
    xl: 'max-w-xl',
    '2xl': 'max-w-2xl',
    '3xl': 'max-w-3xl',
    '4xl': 'max-w-4xl',
    '5xl': 'max-w-5xl',
  }

  return createPortal(
    <AnimatePresence>
      {isOpen && (
        <>
          {/* Z-70 Overlay: Fade Transition */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            className='fixed inset-0 z-[70] bg-ink/40 backdrop-blur-sm'
            onClick={onClose}
          />

          {/* Z-71 Panel Container: Click to close (clicks on backdrop) */}
          <div
            className='fixed inset-0 z-[71] grid place-items-center p-4 sm:p-8'
            onClick={onClose}
          >
            {/* The Glass Card */}
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 10 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 10 }}
              transition={{ type: 'spring', damping: 25, stiffness: 300 }}
              className={`w-full ${sizeClasses[size]} glass bg-surface/95 rounded-3xl shadow-2xl flex flex-col overflow-hidden max-h-[90vh]`}
              onClick={e => e.stopPropagation()}
            >
              {/* Header */}
              <div className='flex shrink-0 items-center justify-between border-b border-border/50 px-6 py-4'>
                <div className='flex-1'>
                  {title && (
                    <h2 className='text-lg font-bold text-ink font-heading'>
                      {title}
                    </h2>
                  )}
                </div>

                <button
                  onClick={onClose}
                  className='ml-4 flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-ink-muted transition-colors hover:bg-surface-variant hover:text-ink active:scale-95'
                  aria-label='Close modal'
                >
                  <TbX className='h-5 w-5' />
                </button>
              </div>

              {/* Content area */}
              <div className='custom-scrollbar flex-1 overflow-y-auto px-6 py-6'>
                {children}
              </div>
            </motion.div>
          </div>
        </>
      )}
    </AnimatePresence>,
    document.body
  )
}
