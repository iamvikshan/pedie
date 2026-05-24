'use client'

import { AnimatePresence, motion } from 'motion/react'
import { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'

interface GlassPopoutProps {
  isOpen: boolean
  onClose: () => void
  children: React.ReactNode
  withOverlay?: boolean
  lockScroll?: boolean
  className?: string
}

export function GlassPopout({
  isOpen,
  onClose,
  children,
  withOverlay = false,
  lockScroll = false,
  className = '',
}: GlassPopoutProps) {
  const [mounted, setMounted] = useState(false)

  useEffect(() => {
    let rafId: number | null = null
    rafId = window.requestAnimationFrame(() => setMounted(true))
    return () => {
      if (rafId !== null) window.cancelAnimationFrame(rafId)
    }
  }, [])

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isOpen) onClose()
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [isOpen, onClose])

  useEffect(() => {
    if (!lockScroll || !isOpen) return

    const win = window as Window & {
      __glassPopoutScrollLockCount__?: number
      __glassPopoutOriginalOverflow__?: string
    }

    const currentCount = win.__glassPopoutScrollLockCount__ ?? 0
    if (currentCount === 0) {
      win.__glassPopoutOriginalOverflow__ = document.body.style.overflow
    }

    win.__glassPopoutScrollLockCount__ = currentCount + 1
    document.body.style.overflow = 'hidden'

    return () => {
      const remainingCount = (win.__glassPopoutScrollLockCount__ ?? 1) - 1
      if (remainingCount <= 0) {
        document.body.style.overflow = win.__glassPopoutOriginalOverflow__ ?? ''
        delete win.__glassPopoutScrollLockCount__
        delete win.__glassPopoutOriginalOverflow__
      } else {
        win.__glassPopoutScrollLockCount__ = remainingCount
      }
    }
  }, [isOpen, lockScroll])

  return (
    <>
      {mounted &&
        withOverlay &&
        createPortal(
          <AnimatePresence>
            {isOpen && (
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.3, ease: 'easeInOut' }}
                onClick={onClose}
                className='fixed inset-0 z-[40] bg-background/60 backdrop-blur-md cursor-pointer'
                aria-hidden='true'
              />
            )}
          </AnimatePresence>,
          document.body
        )}

      <AnimatePresence>
        {isOpen && (
          <motion.div
            initial={{ opacity: 0, y: -10, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -10, scale: 0.98 }}
            transition={{ type: 'spring', damping: 25, stiffness: 300 }}
            className={`absolute z-[50] overflow-hidden rounded-2xl glass-depth ${className}`}
            // 4. Important: Add pointer-events-auto so the popout itself catches the mouse!
            style={{ pointerEvents: 'auto' }}
          >
            {children}
          </motion.div>
        )}
      </AnimatePresence>
    </>
  )
}
