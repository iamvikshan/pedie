import * as React from 'react'

export interface InputProps extends Omit<
  React.InputHTMLAttributes<HTMLInputElement>,
  'size'
> {
  size?: 'sm' | 'md' | 'lg'
}

export const Input = React.forwardRef<HTMLInputElement, InputProps>(
  ({ className = '', size = 'md', ...props }, ref) => {
    const baseStyles =
      'w-full border border-border bg-surface-variant text-ink placeholder:text-ink-muted focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary disabled:opacity-50'

    const sizes = {
      sm: 'rounded-md px-3 py-1.5 text-sm',
      md: 'rounded-lg px-3 py-2 text-sm',
      lg: 'rounded-lg px-4 py-2.5 text-base',
    }

    const combinedClassName = `${baseStyles} ${sizes[size]} ${className}`

    return <input className={combinedClassName} ref={ref} {...props} />
  }
)

Input.displayName = 'Input'
