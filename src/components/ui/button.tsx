'use client'

import * as React from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { TbCheck, TbLoader2, TbX } from 'react-icons/tb'
import Link from 'next/link'
export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?:
    | 'premium'
    | 'primary'
    | 'secondary'
    | 'outline'
    | 'ghost'
    | 'inverse'
  size?: 'sm' | 'md' | 'lg' | 'icon'
  status?: 'idle' | 'loading' | 'success' | 'error'
  loadingText?: string
  successText?: string
  errorText?: string
  href?: string
}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  (
    {
      className = '',
      variant = 'primary',
      size = 'md',
      status,
      loadingText,
      successText = 'Done',
      errorText = 'Error',
      disabled,
      href,
      children,
      ...props
    },
    ref
  ) => {
    const baseStyles =
      'group inline-flex items-center justify-center font-bold transition-all duration-200 active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/50 disabled:pointer-events-none disabled:opacity-50 disabled:scale-100 overflow-hidden'

    const variants = {
      premium: 'bg-ink text-surface shadow-md hover:bg-ink/90 hover:shadow-lg',
      primary:
        'bg-primary text-white shadow-md hover:bg-primary/90 hover:shadow-lg',
      secondary:
        'border-2 border-border bg-surface text-ink hover:border-primary/50 hover:bg-surface-variant',
      outline:
        'border-2 border-primary bg-transparent text-primary hover:bg-primary hover:text-white',
      ghost:
        'bg-transparent text-ink hover:bg-surface-variant hover:text-primary',

      // For use on dark (bg-ink) or vibrant (bg-primary) backgrounds
      inverse:
        'bg-surface text-ink shadow-lg hover:bg-surface-variant hover:text-primary',
    }

    const sizes = {
      sm: 'h-9 px-4 text-xs rounded-full',
      md: 'h-11 px-6 text-sm rounded-full',
      lg: 'h-14 px-8 text-base rounded-full',
      icon: 'h-10 w-10 rounded-full shrink-0',
    }

    const isErrorState = status === 'error'
    const errorOverride = isErrorState
      ? '!bg-error !text-white !border-error'
      : ''
    const combinedClassName = `${baseStyles} ${variants[variant]} ${sizes[size]} ${errorOverride} ${className}`
    const isDisabled = disabled || status === 'loading' || status === 'success'

    // We extract the inner content so we can reuse it for both <button> and <Link>
    const innerContent = !status ? (
      children
    ) : (
      <AnimatePresence mode='wait'>
        {status === 'loading' && (
          <motion.div
            key='loading'
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            transition={{ duration: 0.2 }}
            className='flex items-center gap-2'
          >
            <TbLoader2 className='h-5 w-5 animate-spin' />
            {loadingText && <span>{loadingText}</span>}
          </motion.div>
        )}
        {status === 'success' && (
          <motion.div
            key='success'
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            transition={{ duration: 0.2 }}
            className='flex items-center gap-1.5'
          >
            <TbCheck className='h-5 w-5' />
            {successText && <span>{successText}</span>}
          </motion.div>
        )}
        {status === 'error' && (
          <motion.div
            key='error'
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            transition={{ duration: 0.2 }}
            className='flex items-center gap-1.5'
          >
            <TbX className='h-5 w-5' />
            {errorText && <span>{errorText}</span>}
          </motion.div>
        )}
        {status === 'idle' && (
          <motion.div
            key='idle'
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            transition={{ duration: 0.2 }}
            className='flex items-center gap-1.5'
          >
            {children}
          </motion.div>
        )}
      </AnimatePresence>
    )

    // If an href is provided, render a Next.js Link instead of a button
    if (href) {
      return (
        <Link href={href} className={combinedClassName}>
          {innerContent}
        </Link>
      )
    }

    // Otherwise, render standard button
    return (
      <button
        className={combinedClassName}
        disabled={isDisabled}
        ref={ref}
        {...props}
      >
        {innerContent}
      </button>
    )
  }
)

Button.displayName = 'Button'
