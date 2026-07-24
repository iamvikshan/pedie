import * as React from "react"

export type FormFieldProps = {
  label?: string
  required?: boolean
  error?: string | null
  helperText?: string
  children: React.ReactNode
  className?: string
}

export function FormField({
  label,
  required,
  error,
  helperText,
  children,
  className = "",
}: FormFieldProps) {
  return (
    <div className={`flex w-full flex-col gap-1.5 ${className}`}>
      {label && (
        <label className='text-xs font-bold uppercase tracking-wider text-ink-muted flex items-center gap-1'>
          {label}
          {required && (
            <span className='text-error' aria-hidden='true'>
              *
            </span>
          )}
        </label>
      )}
      {children}
      {error ? (
        <span className='text-xs font-medium text-error'>{error}</span>
      ) : helperText ? (
        <span className='text-xs text-ink-muted'>{helperText}</span>
      ) : null}
    </div>
  )
}
