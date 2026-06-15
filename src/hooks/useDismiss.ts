'use client'

import { useEffect, useState, type RefObject } from 'react'
import { useClickOutside } from '@/hooks/useClickOutside'

type UseDismissOptions = {
  isOpen: boolean
  onClose: () => void
  /** Lock document scroll when open. Defaults to true for modals/drawers, false for popovers. */
  lockScroll?: boolean
  /** Ref for click-outside detection. When provided, mousedown outside this ref triggers close. */
  containerRef?: RefObject<HTMLElement | null>
  /** Listen for Escape key. Defaults to true. */
  escapeKey?: boolean
}

/**
 * Unified dismissal controller for all overlay types.
 * Handles: hydration-safe mounting, Escape key, scroll lock, and click-outside.
 */
export function useDismiss({
  isOpen,
  onClose,
  lockScroll = true,
  containerRef,
  escapeKey = true,
}: UseDismissOptions) {
  const [mounted, setMounted] = useState(false)

  // Hydration-safe mount (same rAF trick from usePopupLogic)
  useEffect(() => {
    const id = window.requestAnimationFrame(() => {
      setMounted(true)
    })
    return () => {
      window.cancelAnimationFrame(id)
    }
  }, [])

  // Escape key
  useEffect(() => {
    if (!escapeKey) return
    const handler = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isOpen) onClose()
    }
    window.addEventListener('keydown', handler)
    return () => {
      window.removeEventListener('keydown', handler)
    }
  }, [isOpen, onClose, escapeKey])

  // Scroll lock (reference-counted, from usePopupLogic)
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
      const remaining = (win.__pedieScrollLockCount__ ?? 1) - 1
      if (remaining <= 0) {
        document.body.style.overflow = win.__pedieOriginalOverflow__ ?? ''
        delete win.__pedieScrollLockCount__
        delete win.__pedieOriginalOverflow__
      } else {
        win.__pedieScrollLockCount__ = remaining
      }
    }
  }, [isOpen, lockScroll])

  // Click-outside (only when containerRef is provided -- for non-portaled popovers)
  useClickOutside(
    containerRef ?? { current: null },
    onClose,
    !!containerRef && isOpen
  )

  return { mounted }
}
