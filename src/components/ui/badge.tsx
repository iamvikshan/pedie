import * as React from 'react'

export interface BadgeProps extends React.HTMLAttributes<HTMLSpanElement> {
  variant?:
    | 'default'
    | 'success'
    | 'error'
    | 'warning'
    | 'info'
    | 'green'
    | 'discount'
    | 'premium'
    | 'outline'
  size?: 'sm' | 'md' | 'lg'
}

export function Badge({
  variant = 'default',
  size = 'md',
  className = '',
  children,
  ...props
}: BadgeProps) {
  const baseStyles = 'inline-flex items-center rounded-full font-medium'

  const variants = {
    default: 'bg-surface text-ink',
    success: 'bg-success-bg text-success',
    error: 'bg-error-bg text-error',
    warning: 'bg-warning-bg text-warning',
    info: 'bg-info-bg text-info',
    green: 'bg-primary/10 text-primary',
    discount: 'bg-error/10 text-error',
    premium: 'bg-badge-premium/10 text-badge-premium',
    outline: 'border border-border/50 bg-transparent text-ink-muted',
  }

  const sizes = {
    sm: 'px-1.5 py-0.5 text-[10px]',
    md: 'px-2 py-0.5 text-xs',
    lg: 'px-2.5 py-1 text-xs font-bold',
  }

  const combinedClassName = `${baseStyles} ${variants[variant]} ${sizes[size]} ${className}`

  return (
    <span className={combinedClassName} {...props}>
      {children}
    </span>
  )
}
