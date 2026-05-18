'use client'

import { useScrollDirection } from '@/hooks/useScrollDirection'

export function HeaderScrollWrapper({
  children,
}: {
  children: React.ReactNode
}) {
  const scrollDirection = useScrollDirection()

  return (
    <header
      className={`sticky top-0 z-50 w-full glass-depth motion-safe:transition-transform motion-safe:duration-300 ${
        scrollDirection === 'down' ? '-translate-y-full' : 'translate-y-0'
      }`}
    >
      {children}
    </header>
  )
}
