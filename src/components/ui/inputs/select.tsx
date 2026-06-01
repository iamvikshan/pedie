'use client'

import * as React from 'react'
import { TbChevronDown } from 'react-icons/tb'

export interface SelectProps extends Omit<
  React.SelectHTMLAttributes<HTMLSelectElement>,
  'size'
> {
  size?: 'sm' | 'md' | 'lg'
}

/**
 * Native select primitive wrapper.
 * Prefer `<Dropdown>` from `@components/ui/inputs/dropdown` where customizable glass aesthetics are required.
 */
export const Select = React.forwardRef<HTMLSelectElement, SelectProps>(
  ({ className = '', size = 'md', children, ...props }, ref) => {
    const baseStyles =
      'w-full appearance-none border border-border/50 bg-surface-variant/30 text-ink cursor-pointer focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary disabled:opacity-50'

    const sizes = {
      sm: 'rounded-2xl pl-3 pr-10 py-1.5 text-sm',
      md: 'rounded-2xl pl-3 pr-10 py-2 text-sm',
      lg: 'rounded-2xl pl-4 pr-12 py-2.5 text-base',
    }

    const combinedClassName = `${baseStyles} ${sizes[size]} ${className}`

    return (
      <div className='relative w-full'>
        <select className={combinedClassName} ref={ref} {...props}>
          {children}
        </select>
        <TbChevronDown
          aria-hidden='true'
          className='pointer-events-none absolute right-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted'
        />
      </div>
    )
  }
)

Select.displayName = 'Select'
