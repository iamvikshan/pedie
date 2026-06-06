import React, { ReactNode } from 'react'

export function HeroShell({
  children,
  className = '',
  background,
}: {
  children: ReactNode
  className?: string
  background?: ReactNode
}) {
  return (
    <div
      className={`relative rounded-3xl overflow-hidden bg-surface-variant border border-border/50 shadow-sm w-full ${className}`}
    >
      {background}
      <div className='relative z-20 h-full w-full flex flex-col'>
        {children}
      </div>
    </div>
  )
}
