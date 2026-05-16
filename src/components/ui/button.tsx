import * as React from 'react'

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'premium' | 'primary' | 'secondary' | 'outline' | 'ghost'
  size?: 'sm' | 'md' | 'lg' | 'icon'
}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  (
    { className = '', variant = 'primary', size = 'md', children, ...props },
    ref
  ) => {
    // Pedie 2.0 Base: Physical tap scaling, flex centering, smooth transitions
    const baseStyles =
      'inline-flex items-center justify-center font-bold transition-all duration-200 active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/50 disabled:pointer-events-none disabled:opacity-50 disabled:scale-100'

    const variants = {
      // The "High-End Retail Inversion" (Dark slate anchor)
      premium: 'bg-ink text-surface shadow-md hover:bg-ink/90 hover:shadow-lg',
      // The classic brand color
      primary:
        'bg-primary text-white shadow-md hover:bg-primary/90 hover:shadow-lg',
      // Thicker 2px borders for that sturdy, tactile hardware feel
      secondary:
        'border-2 border-border bg-surface text-ink hover:border-primary/50 hover:bg-surface-variant',
      outline:
        'border-2 border-primary bg-transparent text-primary hover:bg-primary hover:text-white',
      // Clean, borderless hover states
      ghost:
        'bg-transparent text-ink hover:bg-surface-variant hover:text-primary',
    }

    // Standardized sizing (upgraded to rounded-full for the premium "pill" aesthetic)
    const sizes = {
      sm: 'h-9 px-4 text-xs rounded-full',
      md: 'h-11 px-6 text-sm rounded-full',
      lg: 'h-14 px-8 text-base rounded-full',
      icon: 'h-10 w-10 rounded-full shrink-0', // Perfect for perfectly circular icon buttons
    }

    const combinedClassName = `${baseStyles} ${variants[variant]} ${sizes[size]} ${className}`

    return (
      <button className={combinedClassName} ref={ref} {...props}>
        {children}
      </button>
    )
  }
)

Button.displayName = 'Button'
