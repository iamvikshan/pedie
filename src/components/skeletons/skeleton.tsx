interface SkeletonProps {
  className?: string
}

export function Skeleton({ className = '' }: SkeletonProps) {
  return (
    <div
      className={`animate-pulse bg-surface-variant ${className}`}
      role='status'
      aria-label='Loading...'
    />
  )
}
