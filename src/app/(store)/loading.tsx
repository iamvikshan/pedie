import { Logo } from "@components/ui/logo"

export default function GlobalLoading() {
  return (
    <output
      aria-live='polite'
      className='flex min-h-[70vh] w-full flex-col items-center justify-center gap-8'
    >
      <div className='flex flex-col items-center gap-6'>
        {/* The Brand Logo - pulsing gently */}
        <div className='animate-pulse'>
          <Logo
            variant='full'
            iconClassName='size-16'
            textClassName='text-4xl'
            className='pointer-events-none'
          />
        </div>

        {/* Sleek Minimalist Loading Bar */}
        <div className='relative h-1.5 w-32 overflow-hidden rounded-full bg-muted/60 shadow-inner'>
          <div className='absolute left-0 top-0 h-full w-full animate-pulse rounded-full bg-primary/20' />
          <div className='absolute left-0 top-0 h-full w-1/2 rounded-full bg-primary animate-pulse' />
        </div>

        <span className='text-xs font-bold uppercase tracking-widest text-muted-foreground animate-pulse'>
          Loading...
        </span>
      </div>
    </output>
  )
}
