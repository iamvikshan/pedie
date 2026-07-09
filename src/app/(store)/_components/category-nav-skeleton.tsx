export function CategoryNavSkeleton() {
  return (
    <output
      className='flex items-center gap-2 overflow-hidden py-1 xl:gap-6'
      aria-label='Loading navigation categories...'
    >
      {Array.from({ length: 5 }).map((_, i) => (
        <div
          key={i}
          className='h-8 w-24 shrink-0 rounded-full bg-surface-variant animate-pulse'
        />
      ))}
    </output>
  )
}
