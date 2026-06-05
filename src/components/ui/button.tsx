'use client'

import * as React from 'react'
import { AnimatePresence, motion, useReducedMotion } from 'motion/react'
import { TbCheck, TbLoader2, TbX } from 'react-icons/tb'
import Link from 'next/link'

type BaseButtonProps = {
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
  className?: string
  children?: React.ReactNode
  disabled?: boolean
  onClick?: React.MouseEventHandler<HTMLElement>
}

// 2. Discriminated Union
type ButtonAsButton = BaseButtonProps &
  Omit<React.ButtonHTMLAttributes<HTMLButtonElement>, keyof BaseButtonProps> & {
    href?: never
  }

type ButtonAsLink = BaseButtonProps &
  Omit<React.AnchorHTMLAttributes<HTMLAnchorElement>, keyof BaseButtonProps> & {
    href: string
  }

export type ButtonProps = ButtonAsButton | ButtonAsLink

export const Button = React.forwardRef<
  HTMLButtonElement | HTMLAnchorElement,
  ButtonProps
>(
  (
    {
      className = '',
      variant = 'primary',
      size = 'md',
      status,
      loadingText,
      successText = 'Done',
      errorText = 'Error',
      href,
      children,
      disabled,
      onClick,
      ...props
    },
    ref
  ) => {
    const shouldReduceMotion = useReducedMotion()

    const animationProps = shouldReduceMotion
      ? {
          initial: { opacity: 0 },
          animate: { opacity: 1 },
          exit: { opacity: 0 },
          transition: { duration: 0 },
        }
      : {
          initial: { opacity: 0, y: 10 },
          animate: { opacity: 1, y: 0 },
          exit: { opacity: 0, y: -10 },
          transition: { duration: 0.2 },
        }

    const baseStyles =
      'group inline-flex items-center justify-center font-bold transition-all duration-200 active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/50 disabled:pointer-events-none disabled:opacity-50 disabled:scale-100 overflow-hidden'

    const variants = {
      premium: 'bg-ink text-surface shadow-md hover:bg-ink/90 hover:shadow-lg',
      primary:
        'bg-primary text-on-primary shadow-md hover:bg-primary/90 hover:shadow-lg',
      secondary:
        'border-2 border-border bg-surface text-ink hover:border-primary/50 hover:bg-surface-variant',
      outline:
        'border-2 border-primary bg-transparent text-primary hover:bg-primary hover:text-on-primary',
      ghost:
        'bg-transparent text-ink hover:bg-surface-variant hover:text-primary',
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
      ? '!bg-error !text-on-primary !border-error'
      : ''

    const isExplicitlyDisabled = disabled ?? false
    const isDisabled =
      isExplicitlyDisabled || status === 'loading' || status === 'success'

    const combinedClassName = `${baseStyles} ${variants[variant]} ${sizes[size]} ${errorOverride} ${
      isDisabled && href ? 'pointer-events-none opacity-50 scale-100' : ''
    } ${className}`

    const innerContent = !status ? (
      children
    ) : (
      <AnimatePresence mode='wait'>
        {status === 'loading' && (
          <motion.div
            key='loading'
            {...animationProps}
            className='flex items-center gap-2'
          >
            <TbLoader2 className='h-5 w-5 animate-spin' />
            {loadingText && <span>{loadingText}</span>}
          </motion.div>
        )}
        {status === 'success' && (
          <motion.div
            key='success'
            {...animationProps}
            className='flex items-center gap-1.5'
          >
            <TbCheck className='h-5 w-5' />
            {successText && <span>{successText}</span>}
          </motion.div>
        )}
        {status === 'error' && (
          <motion.div
            key='error'
            {...animationProps}
            className='flex items-center gap-1.5'
          >
            <TbX className='h-5 w-5' />
            {errorText && <span>{errorText}</span>}
          </motion.div>
        )}
        {status === 'idle' && (
          <motion.div
            key='idle'
            {...animationProps}
            className='flex items-center gap-1.5'
          >
            {children}
          </motion.div>
        )}
      </AnimatePresence>
    )

    // Properly typed handler for both elements
    const handleClick = (e: React.MouseEvent<HTMLElement>) => {
      if (isDisabled) {
        e.preventDefault()
        return
      }
      onClick?.(e)
    }

    if (href !== undefined) {
      return (
        <Link
          href={href}
          className={combinedClassName}
          onClick={handleClick}
          aria-disabled={isDisabled}
          tabIndex={isDisabled ? -1 : undefined}
          ref={ref as React.Ref<HTMLAnchorElement>}
          {...(props as React.AnchorHTMLAttributes<HTMLAnchorElement>)}
        >
          {innerContent}
        </Link>
      )
    }

    return (
      <button
        className={combinedClassName}
        onClick={handleClick}
        ref={ref as React.Ref<HTMLButtonElement>}
        {...(props as React.ButtonHTMLAttributes<HTMLButtonElement>)}
        disabled={isDisabled}
      >
        {innerContent}
      </button>
    )
  }
)

Button.displayName = 'Button'
