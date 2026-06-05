import * as React from 'react'

export interface TextareaProps extends Omit<
  React.TextareaHTMLAttributes<HTMLTextAreaElement>,
  'size'
> {
  size?: 'sm' | 'md' | 'lg'
  variant?: 'default' | 'code'
}

export const Textarea = React.forwardRef<HTMLTextAreaElement, TextareaProps>(
  ({ className = '', size = 'md', variant = 'default', ...props }, ref) => {
    const baseStyles =
      'w-full border border-border/50 bg-surface-variant/30 text-ink placeholder:text-ink-muted focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary disabled:opacity-50 transition-colors'

    const sizes = {
      sm: 'rounded-2xl px-3 py-1.5 text-sm',
      md: 'rounded-2xl px-3 py-2 text-sm',
      lg: 'rounded-2xl px-4 py-2.5 text-base',
    }

    const variantStyles =
      variant === 'code' ? 'font-mono text-xs resize-none' : ''

    const combinedClassName = `${baseStyles} ${sizes[size]} ${variantStyles} ${className}`

    return <textarea className={combinedClassName} ref={ref} {...props} />
  }
)

Textarea.displayName = 'Textarea'
