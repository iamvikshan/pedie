'use client'

import { useEffect, useState } from 'react'

import type { ScrollDirection } from '@app-types/ui/components'
export const SCROLL_THRESHOLD = 10

export function useScrollDirection(): ScrollDirection {
  const [direction, setDirection] = useState<ScrollDirection>('up')

  useEffect(() => {
    let lastY = window.scrollY

    const onScroll = () => {
      const currentY = window.scrollY

      // SAFETY NET: If we are at the very top of the page, ALWAYS lock the header to visible.
      // This prevents iOS/macOS rubber-banding from hiding the header at the top.
      if (currentY <= 50) {
        setDirection('up')
        lastY = currentY
        return
      }

      const delta = currentY - lastY

      if (Math.abs(delta) >= SCROLL_THRESHOLD) {
        setDirection(delta > 0 ? 'down' : 'up')
        lastY = currentY
      }
    }

    window.addEventListener('scroll', onScroll, { passive: true })
    return () => {
      window.removeEventListener('scroll', onScroll)
    }
  }, [])

  return direction
}
