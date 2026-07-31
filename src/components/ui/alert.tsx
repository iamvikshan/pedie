import * as React from "react"

export type AlertProps = {
  variant: "success" | "error" | "warning" | "info"
} & React.HTMLAttributes<HTMLDivElement>

export function Alert({
  variant,
  className = "",
  children,
  ...props
}: AlertProps) {
  const baseStyles = "rounded-lg p-3 text-sm"

  const variants = {
    success: "bg-success/15 text-success",
    error: "bg-destructive/15 text-destructive",
    warning: "bg-warning/15 text-warning",
    info: "bg-info/15 text-info",
  }

  const combinedClassName = `${baseStyles} ${variants[variant]} ${className}`

  return (
    <div className={combinedClassName} role='alert' {...props}>
      {children}
    </div>
  )
}
