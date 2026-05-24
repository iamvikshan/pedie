'use client'

import { useState, useEffect } from 'react'
import { useScrollDirection } from '@/hooks/useScrollDirection'

export function HeaderScrollWrapper({
  children,
}: {
  children: React.ReactNode
}) {
  const scrollDirection = useScrollDirection()
  const [isSuppressed, setIsSuppressed] = useState(false)

  useEffect(() => {
    const handleSuppress = (e: CustomEvent<boolean>) => {
      // ONLY suppress the global header if we are on desktop (width >= 768px).
      // On mobile, the sticky bar is at the bottom, so they don't collide.
      if (window.innerWidth >= 768) {
        setIsSuppressed(e.detail)
      } else {
        setIsSuppressed(false)
      }
    }

    // Also listen for resize events just in case they rotate their iPad
    const handleResize = () => {
      if (window.innerWidth < 768) setIsSuppressed(false)
    }

    window.addEventListener('pedie-sticky-bar', handleSuppress as EventListener)
    window.addEventListener('resize', handleResize)

    return () => {
      window.removeEventListener(
        'pedie-sticky-bar',
        handleSuppress as EventListener
      )
      window.removeEventListener('resize', handleResize)
    }
  }, [])

  const isHidden = isSuppressed || scrollDirection === 'down'

  return (
    <header
      className={`sticky top-0 z-50 w-full glass-depth motion-safe:transition-transform motion-safe:duration-300 ${
        isHidden ? '-translate-y-full' : 'translate-y-0'
      }`}
    >
      {children}
    </header>
  )
}
