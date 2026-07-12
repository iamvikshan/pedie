import { Logo } from "@/components/ui/logo"
import { TbLock } from "react-icons/tb"

type CheckoutLayoutProps = {
  children: React.ReactNode
}

export default function CheckoutLayout({ children }: CheckoutLayoutProps) {
  return (
    <div className='min-h-screen flex flex-col bg-surface text-ink antialiased'>
      {/* Distraction-Free Secure Header */}
      <header className='sticky top-0 z-50 shrink-0 border-b border-border/50 bg-surface/80 backdrop-blur-md'>
        <div className='mx-auto flex h-20 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8'>
          {/* Left: Left-aligned Premium Logo */}
          <Logo variant='full' className='scale-95' />

          {/* Right: Security Badge */}
          <div className='flex items-center gap-2 rounded-full border border-primary/20 bg-primary/5 px-4 py-1.5 text-xs font-semibold text-primary tracking-wide'>
            <TbLock className='h-4 w-4 animate-pulse' />
            <span className='uppercase tracking-widest'>Secure Checkout</span>
          </div>
        </div>
      </header>

      {/* Main Content Area */}
      <main className='flex-1 bg-surface-variant/5'>
        <div className='mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8'>
          {children}
        </div>
      </main>
    </div>
  )
}
