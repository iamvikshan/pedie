import * as React from "react"

export type EmptyStateProps = {
  icon: React.ComponentType<{ className?: string }>
  title: string
  description?: string
} & React.HTMLAttributes<HTMLDivElement>

export function EmptyState({
  icon: Icon,
  title,
  description,
  className = "",
  children,
  ...props
}: EmptyStateProps) {
  return (
    <div
      className={`flex flex-col items-center justify-center py-16 px-4 text-center bg-muted rounded-xl border border-border ${className}`}
      {...props}
    >
      <Icon className='w-16 h-16 text-muted-foreground mb-4' />
      <h3 className='text-xl font-semibold text-foreground mb-2'>{title}</h3>
      {description && (
        <p className='text-muted-foreground max-w-md'>{description}</p>
      )}
      {children}
    </div>
  )
}
