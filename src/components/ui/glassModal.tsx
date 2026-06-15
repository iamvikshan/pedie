'use client'

import { createPortal } from 'react-dom'
import { AnimatePresence, motion } from 'motion/react'
import { TbX } from 'react-icons/tb'
import { useDismiss } from '@/hooks/useDismiss'
import { Overlay } from '@/components/ui/overlay'
import { springTransition } from '@lib/motion'

type GlassModalProps = {
  isOpen: boolean
  onClose: () => void
  size?: 'sm' | 'md' | 'lg' | 'xl' | '2xl' | '3xl' | '4xl' | '5xl'
  title?: React.ReactNode
  children: React.ReactNode
  footer?: React.ReactNode
}

/**
 * Standard modal panel component with premium liquid glass and fluid curves.
 */
export function GlassModal({
  isOpen,
  onClose,
  size = '2xl',
  title,
  children,
  footer,
}: GlassModalProps) {
  const { mounted } = useDismiss({ isOpen, onClose })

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
    <>
      <Overlay isOpen={isOpen} onClick={onClose} />

      <AnimatePresence>
        {isOpen && (
          <div
            className='fixed inset-0 z-[71] grid place-items-center p-4 sm:p-8'
            onClick={onClose}
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 10 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 10 }}
              transition={springTransition}
              className={`w-full ${sizeClasses[size]} bg-surface border border-border/50 rounded-3xl shadow-2xl flex flex-col overflow-hidden max-h-[90vh]`}
              onClick={e => {
                e.stopPropagation()
              }}
            >
              {/* Header */}
              <div className='flex shrink-0 items-center justify-between border-b border-border/50 px-6 py-4 bg-surface-variant/10'>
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

              {/* Footer */}
              {footer && (
                <div className='shrink-0 border-t border-border/50 p-6 bg-surface-variant/30'>
                  {footer}
                </div>
              )}
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </>,
    document.body
  )
}
