import { OrderStatusUpdater } from '@components/admin/orderStatusUpdater'
import { TrackingForm } from '@components/admin/trackingForm'
import { OrderStatusTimeline } from '@components/orders/statusTimeline'
import { formatKes } from '@/lib/pricing'
import { getAdminOrderDetail } from '@data/admin'
import { formatDate } from '@/lib/format/date'
import { notFound } from 'next/navigation'

export default async function AdminOrderDetailPage({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  const { id } = await params
  const { order, items, customer } = await getAdminOrderDetail(id)

  if (!order) {
    notFound()
  }

  const rawAddress = order.shipping_address
  const isAddressObject =
    typeof rawAddress === 'object' &&
    rawAddress !== null &&
    !Array.isArray(rawAddress)

  const shippingAddress = isAddressObject
    ? {
        full_name:
          typeof (rawAddress as Record<string, unknown>).full_name === 'string'
            ? String((rawAddress as Record<string, unknown>).full_name)
            : '',
        address:
          typeof (rawAddress as Record<string, unknown>).address === 'string'
            ? String((rawAddress as Record<string, unknown>).address)
            : '',
        city:
          typeof (rawAddress as Record<string, unknown>).city === 'string'
            ? String((rawAddress as Record<string, unknown>).city)
            : '',
        phone:
          typeof (rawAddress as Record<string, unknown>).phone === 'string'
            ? String((rawAddress as Record<string, unknown>).phone)
            : '',
      }
    : null

  const trackingInfo = order.tracking_info as Record<string, string> | null

  return (
    <div className='space-y-6'>
      <div className='flex items-center justify-between'>
        <h2 className='text-xl font-semibold text-ink'>
          Order {String(order.id ?? '').slice(0, 8)}…
        </h2>
      </div>

      <OrderStatusTimeline status={(order.status as string) ?? 'pending'} />

      <div className='grid gap-6 md:grid-cols-2'>
        {/* Order Info */}
        <div className='rounded-lg border border-border bg-surface-variant p-4'>
          <h3 className='mb-3 font-medium text-ink'>Order Information</h3>
          <dl className='space-y-2 text-sm'>
            <div className='flex justify-between'>
              <dt className='text-ink-muted'>Order ID</dt>
              <dd className='font-mono text-ink'>{order.id as string}</dd>
            </div>
            <div className='flex justify-between'>
              <dt className='text-ink-muted'>Status</dt>
              <dd className='capitalize text-ink'>
                {(order.status as string) ?? 'pending'}
              </dd>
            </div>
            <div className='flex justify-between'>
              <dt className='text-ink-muted'>Payment Method</dt>
              <dd className='uppercase text-ink'>
                {(order.payment_method as string) ?? '—'}
              </dd>
            </div>
            <div className='flex justify-between'>
              <dt className='text-ink-muted'>Subtotal</dt>
              <dd className='text-ink'>
                {formatKes(order.subtotal_kes as number)}
              </dd>
            </div>
            <div className='flex justify-between'>
              <dt className='text-ink-muted'>Shipping Fee</dt>
              <dd className='text-ink'>
                {formatKes((order.shipping_fee_kes as number) ?? 0)}
              </dd>
            </div>
            <div className='flex justify-between'>
              <dt className='text-ink-muted'>Total</dt>
              <dd className='font-semibold text-ink'>
                {formatKes(order.total_kes as number)}
              </dd>
            </div>
            <div className='flex justify-between'>
              <dt className='text-ink-muted'>Deposit</dt>
              <dd className='text-ink'>
                {formatKes((order.deposit_amount_kes as number) ?? 0)}
              </dd>
            </div>
            <div className='flex justify-between'>
              <dt className='text-ink-muted'>Balance Due</dt>
              <dd className='text-ink'>
                {formatKes((order.balance_due_kes as number) ?? 0)}
              </dd>
            </div>
            {order.payment_ref ? (
              <div className='flex justify-between'>
                <dt className='text-ink-muted'>Payment Ref</dt>
                <dd className='font-mono text-ink'>
                  {String(order.payment_ref)}
                </dd>
              </div>
            ) : null}
            <div className='flex justify-between'>
              <dt className='text-ink-muted'>Created</dt>
              <dd className='text-ink'>
                {order.created_at
                  ? formatDate(order.created_at as string, {
                      includeTime: true,
                    })
                  : '—'}
              </dd>
            </div>
          </dl>
        </div>

        {/* Customer Info */}
        <div className='rounded-lg border border-border bg-surface-variant p-4'>
          <h3 className='mb-3 font-medium text-ink'>Customer</h3>
          {customer ? (
            <dl className='space-y-2 text-sm'>
              <div className='flex justify-between'>
                <dt className='text-ink-muted'>Name</dt>
                <dd className='text-ink'>
                  {customer
                    ? [
                        customer.first_name as string,
                        customer.last_name as string,
                      ]
                        .filter(Boolean)
                        .join(' ') || '—'
                    : '—'}
                </dd>
              </div>
              <div className='flex justify-between'>
                <dt className='text-ink-muted'>Phone</dt>
                <dd className='text-ink'>
                  {(customer.phone as string) ?? '—'}
                </dd>
              </div>
              <div className='flex justify-between'>
                <dt className='text-ink-muted'>Customer ID</dt>
                <dd className='font-mono text-ink'>
                  {String(customer.id ?? '').slice(0, 8)}…
                </dd>
              </div>
            </dl>
          ) : (
            <p className='text-sm text-ink-muted'>Customer not found</p>
          )}

          {shippingAddress && (
            <>
              <h4 className='mt-4 mb-2 text-sm font-medium text-ink'>
                Shipping Address
              </h4>
              <p className='text-sm text-ink-muted'>
                {shippingAddress.full_name && (
                  <>
                    {shippingAddress.full_name}
                    <br />
                  </>
                )}
                {shippingAddress.address && (
                  <>
                    {shippingAddress.address}
                    <br />
                  </>
                )}
                {shippingAddress.city && (
                  <>
                    {shippingAddress.city}
                    <br />
                  </>
                )}
                {shippingAddress.phone && <>{shippingAddress.phone}</>}
              </p>
            </>
          )}
        </div>
      </div>

      {/* Order Items */}
      <div className='rounded-lg border border-border bg-surface-variant p-4'>
        <h3 className='mb-3 font-medium text-ink'>Items</h3>
        <table className='w-full text-left text-sm'>
          <thead>
            <tr className='border-b border-border'>
              <th className='px-2 py-2 font-medium text-ink-muted'>Listing</th>
              <th className='px-2 py-2 font-medium text-ink-muted'>Product</th>
              <th className='px-2 py-2 text-right font-medium text-ink-muted'>
                Price
              </th>
              <th className='px-2 py-2 text-right font-medium text-ink-muted'>
                Deposit
              </th>
            </tr>
          </thead>
          <tbody>
            {(items ?? []).map(item => {
              const listing = item.listing as Record<string, unknown> | null
              const product = listing?.product as {
                brand: { name: string } | null
                name: string
              } | null
              return (
                <tr
                  key={item.id as string}
                  className='border-b border-border last:border-0'
                >
                  <td className='px-2 py-2 font-mono text-xs text-ink'>
                    {(listing?.sku as string) ?? (item.listing_id as string)}
                  </td>
                  <td className='px-2 py-2 text-ink'>
                    {product
                      ? `${product.brand?.name ?? ''} ${product.name}`.trim() ||
                        '—'
                      : '—'}
                  </td>
                  <td className='px-2 py-2 text-right text-ink'>
                    {formatKes(item.unit_price_kes as number)}
                  </td>
                  <td className='px-2 py-2 text-right text-ink'>
                    {formatKes((item.deposit_kes as number) ?? 0)}
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>

      {/* Status Updater + Tracking Form */}
      <div className='grid gap-6 md:grid-cols-2'>
        <OrderStatusUpdater
          orderId={order.id as string}
          currentStatus={(order.status as string) ?? 'pending'}
        />
        <TrackingForm
          orderId={order.id as string}
          initialTracking={trackingInfo}
          initialNotes={(order.notes as string) ?? null}
        />
      </div>
    </div>
  )
}
