import { Logo } from "@/components/ui/logo"
import { buttonVariants } from "@/components/ui/button"
import Link from "next/link"
import { cn } from "@utils/cn"
import { TbArrowLeft, TbLock } from "react-icons/tb"

type CheckoutLayoutProps = {
  children: React.ReactNode
}

export default function CheckoutLayout({ children }: CheckoutLayoutProps) {
  return (
    <div className='min-h-screen flex flex-col bg-background text-foreground antialiased'>
      <header className='shrink-0 border-b border-border bg-card'>
        <div className='mx-auto flex h-20 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8'>
          <div className='flex items-center gap-1 sm:gap-2'>
            <Link
              href='/shop'
              className={cn(
                buttonVariants({ variant: "ghost", size: "icon" }),
                "text-muted-foreground hover:text-foreground",
              )}
              aria-label='Back to shopping'
            >
              <TbArrowLeft className='size-5' />
            </Link>
            <Logo variant='full' className='scale-95' />
          </div>

          <div className='flex items-center gap-2 rounded-full border border-primary/20 bg-primary/5 px-4 py-1.5 text-xs font-semibold text-primary tracking-wide'>
            <TbLock className='size-4' />
            <span className='uppercase tracking-widest'>Secure Checkout</span>
          </div>
        </div>
      </header>

      <main className='flex-1 bg-background'>
        <div className='mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8'>
          {children}
        </div>
      </main>
    </div>
  )
}
