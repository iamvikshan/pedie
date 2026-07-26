import { Logo } from "@/components/ui/logo"
import { Button } from "@components/ui/banned-button"
import { TbArrowLeft, TbLock } from "react-icons/tb"

type CheckoutLayoutProps = {
  children: React.ReactNode
}

export default function CheckoutLayout({ children }: CheckoutLayoutProps) {
  return (
    <div className='min-h-screen flex flex-col bg-surface text-ink antialiased'>
      {/* Distraction-free header — non-sticky (scrolls away like the main site)
          so it never obstructs checkout on small screens, with an explicit
          escape hatch back to the shop (checkout is not a trap). */}
      <header className='shrink-0 border-b border-border/50 bg-surface'>
        <div className='mx-auto flex h-20 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8'>
          {/* Left: back to shopping + logo */}
          <div className='flex items-center gap-1 sm:gap-2'>
            <Button
              href='/shop'
              variant='ghost'
              size='icon'
              aria-label='Back to shopping'
              className='text-ink-muted hover:text-ink'
            >
              <TbArrowLeft className='h-5 w-5' />
            </Button>
            <Logo variant='full' className='scale-95' />
          </div>

          {/* Right: security reassurance */}
          <div className='flex items-center gap-2 rounded-full border border-primary/20 bg-primary/5 px-4 py-1.5 text-xs font-semibold text-primary tracking-wide'>
            <TbLock className='h-4 w-4' />
            <span className='uppercase tracking-widest'>Secure Checkout</span>
          </div>
        </div>
      </header>

      <main className='flex-1 bg-surface-variant/5'>
        <div className='mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8'>
          {children}
        </div>
      </main>
    </div>
  )
}
