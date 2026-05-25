import * as React from 'react'

export interface SelectProps extends Omit<
  React.SelectHTMLAttributes<HTMLSelectElement>,
  'size'
> {
  size?: 'sm' | 'md' | 'lg'
}

export const Select = React.forwardRef<HTMLSelectElement, SelectProps>(
  ({ className = '', size = 'md', children, ...props }, ref) => {
    const baseStyles =
      'w-full appearance-none border border-border/50 bg-surface-variant/30 text-ink cursor-pointer focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary disabled:opacity-50'

    const sizes = {
      sm: 'rounded-2xl px-2 py-1 text-sm',
      md: 'rounded-2xl px-3 py-2 text-sm',
      lg: 'rounded-2xl px-3 py-2.5 text-base',
    }

    const combinedClassName = `${baseStyles} ${sizes[size]} ${className}`

    return (
      <select className={combinedClassName} ref={ref} {...props}>
        {children}
      </select>
    )
  }
)

Select.displayName = 'Select'
