import type { ReactNode } from 'react'

interface LayoutGridProps {
  children: ReactNode
}

export function LayoutGrid({ children }: LayoutGridProps) {
  return (
    <div className='grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6 md:gap-8'>
      {children}
    </div>
  )
}
