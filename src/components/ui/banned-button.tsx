"use client"

import * as React from "react"
import { TbCheck, TbLoader2, TbX } from "react-icons/tb"
import Link from "next/link"

type BaseButtonProps = {
  variant?:
    | "primary"
    | "checkout"
    | "secondary"
    | "outline"
    | "ghost"
    | "inverse"
    | "danger"
    | "glass"
  size?: "sm" | "md" | "lg" | "icon"
  status?: "idle" | "loading" | "success" | "error"
  loadingText?: string
  successText?: string
  errorText?: string
  className?: string
  children?: React.ReactNode
  disabled?: boolean
  onClick?: React.MouseEventHandler<HTMLElement>
  leadingIcon?: React.ReactNode
  trailingIcon?: React.ReactNode
  justify?: "center" | "start" | "end"
  direction?: "row" | "col"
  shape?: "full" | "rounded" | "square"
  isActive?: boolean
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
      className = "",
      variant = "primary",
      size = "md",
      status,
      loadingText,
      successText = "Done",
      errorText = "Error",
      href,
      children,
      disabled,
      onClick,
      leadingIcon,
      trailingIcon,
      justify = "center",
      direction = "row",
      shape = "full",
      isActive = false,
      ...props
    },
    ref,
  ) => {
    // size="icon" sets its own w-10; without treating that as an explicit
    // width, the default "w-fit" was ALSO emitted and won, collapsing icon
    // buttons into a tall oval. Icon buttons are square (→ perfect circle
    // with the default full radius).
    const hasWidthClass = size === "icon" || /\bw-\S+/.test(className)

    const baseStyles =
      "group relative inline-flex items-center font-bold transition-all duration-200 active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/50 overflow-hidden whitespace-nowrap"

    const justifyStyles = {
      center: "justify-center",
      start: "justify-start",
      end: "justify-end",
    }[justify]

    const directionStyles = {
      row: "flex-row",
      col: "flex-col",
    }[direction]

    const disabledStyles =
      "pointer-events-none cursor-not-allowed opacity-50 shadow-none"

    const variants = {
      primary:
        "bg-ink text-surface shadow-md hover:bg-ink/90 hover:shadow-lg border border-transparent",
      // "checkout" is the storefront's primary CTA — buy/add-to-bag/preorder.
      // Uses the Pedie primary token (green #22c55e) per DESIGN.md rather than
      // a raw hex; the token adapts to light and dark themes via globals.css.
      checkout:
        "bg-primary text-on-primary shadow-md hover:bg-primary/90 hover:shadow-lg border border-transparent",
      secondary:
        "bg-surface text-ink border border-border hover:bg-surface-variant",
      outline:
        "bg-transparent text-primary border-2 border-primary hover:bg-primary hover:text-on-primary",
      ghost: "bg-transparent text-ink hover:bg-surface-variant",
      inverse: "bg-surface text-ink shadow-lg hover:bg-surface-variant",
      danger:
        "bg-error text-surface shadow-md hover:bg-error/90 border border-transparent",
      glass:
        "glass text-ink-muted hover:bg-surface-variant/50 hover:text-ink hover:shadow-lg",
    }

    const activeVariants = isActive
      ? {
          primary: "",
          checkout: "",
          secondary:
            "!bg-primary/10 !border-primary/20 !text-primary hover:!bg-primary/20",
          outline: "!bg-primary !text-on-primary",
          ghost: "!bg-surface-variant !text-primary",
          inverse: "",
          danger: "",
          glass: "",
        }[variant] || ""
      : ""

    const sizes = {
      sm: "h-9 px-4 text-xs",
      md: "h-11 px-6 text-sm",
      lg: "h-14 px-8 text-base",
      icon: "h-10 w-10 shrink-0",
    }

    const shapes = {
      full: "rounded-full",
      rounded: "rounded-xl",
      square: "rounded-none",
    }

    const isErrorState = status === "error"
    const errorOverride = isErrorState
      ? "!bg-error !text-on-primary !border-error"
      : ""

    const isExplicitlyDisabled = disabled ?? false
    const isDisabled =
      isExplicitlyDisabled || status === "loading" || status === "success"

    const combinedClassName = `${baseStyles} ${directionStyles} ${justifyStyles} ${hasWidthClass ? "" : "w-fit"} ${variants[variant]} ${activeVariants} ${sizes[size]} ${shapes[shape]} ${errorOverride} ${isDisabled ? disabledStyles : ""} ${className}`

    const isIdle = !status || status === "idle"

    const innerContent = (
      <span className='relative grid place-items-center w-full'>
        <span
          className={`col-start-1 row-start-1 flex ${directionStyles} items-center ${justifyStyles} gap-2 transition-opacity duration-200 ${isIdle ? "opacity-100" : "opacity-0 invisible"}`}
        >
          {leadingIcon && <span className='shrink-0'>{leadingIcon}</span>}
          {children}
          {trailingIcon && <span className='shrink-0'>{trailingIcon}</span>}
        </span>

        <span
          className={`col-start-1 row-start-1 flex items-center justify-center gap-2 transition-opacity duration-200 ${!isIdle ? "opacity-100" : "opacity-0 invisible"}`}
        >
          {status === "loading" && (
            <>
              <TbLoader2 className='h-5 w-5 animate-spin' />
              {loadingText && <span>{loadingText}</span>}
            </>
          )}
          {status === "success" && (
            <>
              <TbCheck className='h-5 w-5' />
              {successText && <span>{successText}</span>}
            </>
          )}
          {status === "error" && (
            <>
              <TbX className='h-5 w-5' />
              {errorText && <span>{errorText}</span>}
            </>
          )}
        </span>
      </span>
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
          ref={ref as React.Ref<HTMLAnchorElement>}
          {...(isDisabled ? { tabIndex: -1 } : {})}
          {...(props as unknown as Omit<
            React.ComponentPropsWithoutRef<typeof Link>,
            "href"
          >)}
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
  },
)

Button.displayName = "Button"
