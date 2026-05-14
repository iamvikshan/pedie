import * as React from 'react'

export interface AlertProps extends React.HTMLAttributes<HTMLDivElement> {
  variant: 'success' | 'error' | 'warning' | 'info'
}

export function Alert({
  variant,
  className = '',
  children,
  ...props
}: AlertProps) {
  const baseStyles = 'rounded-lg p-3 text-sm'

  const variants = {
    success: 'bg-success-bg text-success',
    error: 'bg-error-bg text-error',
    warning: 'bg-warning-bg text-warning',
    info: 'bg-info-bg text-info',
  }

  const combinedClassName = `${baseStyles} ${variants[variant]} ${className}`

  return (
    <div className={combinedClassName} role='alert' {...props}>
      {children}
    </div>
  )
}
