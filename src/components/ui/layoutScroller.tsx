import { forwardRef, type HTMLAttributes, type ReactNode } from 'react'

interface LayoutScrollerProps extends HTMLAttributes<HTMLDivElement> {
  children: ReactNode
}

export const LayoutScroller = forwardRef<HTMLDivElement, LayoutScrollerProps>(
  ({ children, className = '', ...props }, ref) => {
    return (
      <div
        ref={ref}
        className={`flex gap-4 md:gap-5 overflow-x-auto pb-8 pt-2 hide-scrollbar snap-x snap-mandatory ${className}`}
        {...props} // <-- This injects all the mouse events automatically
      >
        {children}
      </div>
    )
  }
)

LayoutScroller.displayName = 'LayoutScroller'
