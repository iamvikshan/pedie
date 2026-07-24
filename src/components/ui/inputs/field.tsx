import * as React from "react"

export type InputProps = {
  size?: "sm" | "md" | "lg"
  variant?: "outlined" | "bare"
} & Omit<React.InputHTMLAttributes<HTMLInputElement>, "size">

export const Input = React.forwardRef<HTMLInputElement, InputProps>(
  ({ className = "", size = "md", variant = "outlined", ...props }, ref) => {
    const baseStyles =
      "w-full text-ink placeholder:text-ink-muted focus:outline-none disabled:opacity-50"

    const variants = {
      // Standalone bordered field on its own surface — the default.
      outlined:
        "border border-border/50 bg-surface-variant/30 focus:border-primary focus:ring-1 focus:ring-primary",
      // Chrome-less field for composing inside a shell (e.g. the search pill)
      // that owns the border, background, and focus ring. Prevents the doubled
      // border/ring that appears when an Input is nested in a styled container.
      bare: "border-0 bg-transparent",
    }

    const sizes = {
      sm: "rounded-2xl px-3 py-1.5 text-sm",
      md: "rounded-2xl px-3 py-2 text-sm",
      lg: "rounded-2xl px-4 py-2.5 text-base",
    }

    // A bare input is shaped and padded by its shell, so it skips size chrome.
    const sizeStyles = variant === "bare" ? "" : sizes[size]

    const combinedClassName =
      `${baseStyles} ${variants[variant]} ${sizeStyles} ${className}`.trim()

    return <input className={combinedClassName} ref={ref} {...props} />
  },
)

Input.displayName = "Input"
