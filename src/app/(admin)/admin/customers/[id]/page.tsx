import { CustomerRoleSwitcher } from '@components/admin/customerRoleSwitcher'
import { formatKes } from '@/lib/pricing'
import { getAdminCustomerDetail } from '@data/admin'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { formatUserName } from '@lib/utils/user'

export default async function AdminCustomerDetailPage({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  const { id } = await params
  const { profile, orders } = await getAdminCustomerDetail(id)

  if (!profile) {
    notFound()
  }

  const customerName = formatUserName(
    profile.first_name as string | null,
    profile.last_name as string | null,
    'Unknown'
  )

  return (
    <div className='space-y-6'>
      <h2 className='text-xl font-semibold text-ink'>
        Customer: {customerName}
      </h2>

      <div className='grid gap-6 md:grid-cols-2'>
        {/* Profile Info */}
        <div className='rounded-lg border border-border bg-surface-variant p-4'>
          <h3 className='mb-3 font-medium text-ink'>Profile</h3>
          <dl className='space-y-2 text-sm'>
            <div className='flex justify-between'>
              <dt className='text-ink-muted'>Name</dt>
              <dd className='text-ink'>{customerName}</dd>
            </div>
            <div className='flex justify-between'>
              <dt className='text-ink-muted'>Phone</dt>
              <dd className='text-ink'>{(profile.phone as string) ?? '—'}</dd>
            </div>
            <div className='flex justify-between'>
              <dt className='text-ink-muted'>Role</dt>
              <dd className='capitalize text-ink'>
                {(profile.role as string) ?? 'customer'}
              </dd>
            </div>
            <div className='flex justify-between'>
              <dt className='text-ink-muted'>Joined</dt>
              <dd className='text-ink'>
                {profile.created_at
                  ? new Date(profile.created_at as string).toLocaleDateString(
                      'en-KE',
                      { timeZone: 'Africa/Nairobi' }
                    )
                  : '—'}
              </dd>
            </div>
          </dl>
        </div>

        {/* Role Switcher */}
        <CustomerRoleSwitcher
          customerId={profile.id as string}
          currentRole={(profile.role as string) ?? 'customer'}
        />
      </div>

      {/* Recent Orders */}
      <div className='rounded-lg border border-border bg-surface-variant p-4'>
        <h3 className='mb-3 font-medium text-ink'>Recent Orders</h3>
        {orders.length === 0 ? (
          <p className='text-sm text-ink-muted'>No orders yet.</p>
        ) : (
          <table className='w-full text-left text-sm'>
            <thead>
              <tr className='border-b border-border'>
                <th className='px-2 py-2 font-medium text-ink-muted'>
                  Order ID
                </th>
                <th className='px-2 py-2 font-medium text-ink-muted'>Status</th>
                <th className='px-2 py-2 text-right font-medium text-ink-muted'>
                  Total
                </th>
                <th className='px-2 py-2 font-medium text-ink-muted'>Date</th>
              </tr>
            </thead>
            <tbody>
              {orders.slice(0, 10).map(order => (
                <tr
                  key={order.id as string}
                  className='border-b border-border last:border-0'
                >
                  <td className='px-2 py-2'>
                    <Link
                      href={`/admin/orders/${order.id as string}`}
                      className='font-mono text-xs text-primary hover:underline'
                    >
                      {(order.id as string).slice(0, 8)}…
                    </Link>
                  </td>
                  <td className='px-2 py-2 capitalize text-ink'>
                    {(order.status as string) ?? 'pending'}
                  </td>
                  <td className='px-2 py-2 text-right text-ink'>
                    {formatKes(order.total_kes as number)}
                  </td>
                  <td className='px-2 py-2 text-ink'>
                    {order.created_at
                      ? new Date(order.created_at as string).toLocaleDateString(
                          'en-KE',
                          { timeZone: 'Africa/Nairobi' }
                        )
                      : '—'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  )
}
