import { requireAuth } from '@lib/auth'
import { AccountNav } from '@components/account/accountNav'

export default async function AccountLayout({
  children,
}: {
  children: React.ReactNode
}) {
  await requireAuth()

  const navLinks = [
    { href: '/account', label: 'Dashboard' },
    { href: '/account/orders', label: 'Orders' },
    { href: '/account/wishlist', label: 'Wishlist' },
    { href: '/account/settings', label: 'Settings' },
  ]

  return (
    <div className='mx-auto max-w-6xl px-4 py-8'>
      <div className='flex flex-col md:flex-row md:gap-8'>
        <AccountNav navLinks={navLinks} />

        {/* Main content */}
        <main className='min-w-0 flex-1'>{children}</main>
      </div>
    </div>
  )
}
