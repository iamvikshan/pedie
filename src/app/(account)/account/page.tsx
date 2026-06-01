import { Button } from '@components/ui/button'
import { getProfile, requireAuth } from '@lib/auth'
import { getOrdersByUser } from '@data/orders'
import Link from 'next/link'

export default async function AccountDashboard() {
  const user = await requireAuth()
  const [profile, orders] = await Promise.all([
    getProfile(),
    getOrdersByUser(user!.id),
  ])

  const memberSince = profile?.created_at
    ? new Date(profile.created_at).toLocaleDateString('en-KE', {
        year: 'numeric',
        month: 'long',
      })
    : 'N/A'

  return (
    <div className='space-y-6'>
      {/* Welcome */}
      <div className='rounded-lg border border-border bg-surface-variant p-6'>
        <h1 className='text-2xl font-bold text-ink'>
          Welcome back, {profile?.first_name || 'there'}!
        </h1>
        <p className='mt-1 text-sm text-ink-muted'>
          Member since {memberSince}
        </p>
      </div>

      {/* Quick Stats */}
      <div className='grid grid-cols-1 gap-4 sm:grid-cols-2'>
        <div className='rounded-lg border border-border bg-surface-variant p-4'>
          <p className='text-sm text-ink-muted'>Total Orders</p>
          <p className='mt-1 text-2xl font-bold text-ink'>{orders.length}</p>
        </div>
        <div className='rounded-lg border border-border bg-surface-variant p-4'>
          <p className='text-sm text-ink-muted'>Member Since</p>
          <p className='mt-1 text-lg font-medium text-ink'>{memberSince}</p>
        </div>
      </div>

      {/* Quick Links */}
      <div className='grid grid-cols-1 gap-4 sm:grid-cols-2'>
        <Link
          href='/account/orders'
          className='rounded-lg border border-border bg-surface-variant p-4 transition-colors hover:bg-surface-variant/80'
        >
          <h3 className='font-medium text-ink'>My Orders</h3>
          <p className='mt-1 text-sm text-ink-muted'>
            View and track your orders
          </p>
        </Link>
        <Link
          href='/account/wishlist'
          className='rounded-lg border border-border bg-surface-variant p-4 transition-colors hover:bg-surface-variant/80'
        >
          <h3 className='font-medium text-ink'>Wishlist</h3>
          <p className='mt-1 text-sm text-ink-muted'>
            Items you&apos;ve saved for later
          </p>
        </Link>
      </div>

      {/* Admin Link */}
      {profile?.role === 'admin' && (
        <Link href='/admin'>
          <Button variant='secondary' className='w-full sm:w-auto'>
            Admin Dashboard
          </Button>
        </Link>
      )}
    </div>
  )
}
