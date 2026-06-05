'use client'

import { useEffect, useState } from 'react'

/**
 * Handles common popup logic including safe hydration mounting,
 * escape key event listening, and global scroll locking with a reference counter.
 */
export function usePopupLogic({
  isOpen,
  onClose,
  lockScroll = true,
}: {
  isOpen: boolean
  onClose: () => void
  lockScroll?: boolean
}) {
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
      if (e.key === 'Escape' && isOpen) {
        onClose()
      }
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [isOpen, onClose])

  useEffect(() => {
    if (!lockScroll || !isOpen) return

    const win = window as Window & {
      __pedieScrollLockCount__?: number
      __pedieOriginalOverflow__?: string
    }

    const currentCount = win.__pedieScrollLockCount__ ?? 0
    if (currentCount === 0) {
      win.__pedieOriginalOverflow__ = document.body.style.overflow
    }

    win.__pedieScrollLockCount__ = currentCount + 1
    document.body.style.overflow = 'hidden'

    return () => {
      const remainingCount = (win.__pedieScrollLockCount__ ?? 1) - 1
      if (remainingCount <= 0) {
        document.body.style.overflow = win.__pedieOriginalOverflow__ ?? ''
        delete win.__pedieScrollLockCount__
        delete win.__pedieOriginalOverflow__
      } else {
        win.__pedieScrollLockCount__ = remainingCount
      }
    }
  }, [isOpen, lockScroll])

  return { mounted }
}
