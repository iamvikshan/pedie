import { Logo } from '@components/ui/logo'

export default function GlobalLoading() {
  return (
    <div
      role='status'
      aria-live='polite'
      className='flex min-h-[70vh] w-full flex-col items-center justify-center gap-8'
    >
      <div className='flex flex-col items-center gap-6'>
        {/* The Brand Logo - pulsing gently */}
        <div className='animate-pulse'>
          <Logo
            variant='full'
            iconClassName='h-16 w-16'
            textClassName='text-4xl'
            className='pointer-events-none' // Prevents clicking the logo while the page is loading
          />
        </div>

        {/* Sleek Minimalist Loading Bar */}
        <div className='relative h-1.5 w-32 overflow-hidden rounded-full bg-surface-variant/60 shadow-inner'>
          {/* Base pulsing glow */}
          <div className='absolute left-0 top-0 h-full w-full animate-pulse rounded-full bg-primary/20' />
          {/* Active progress indicator */}
          <div className='absolute left-0 top-0 h-full w-1/2 rounded-full bg-primary animate-pulse' />
        </div>

        {/* Subtle loading text to reassure the user */}
        <span className='text-xs font-bold uppercase tracking-widest text-ink-muted animate-pulse'>
          Loading...
        </span>
      </div>
    </div>
  )
}
