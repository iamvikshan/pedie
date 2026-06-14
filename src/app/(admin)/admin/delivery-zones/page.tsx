import { AdminPageHeader } from '@/components/admin/layout/adminPageLayout'
import { TbInfoCircle } from 'react-icons/tb'

export const metadata = {
  title: 'Delivery Zones | Admin',
  description: 'Manage shipping zones and delivery fees.',
}

export default function AdminDeliveryZonesPage() {
  return (
    <div className='space-y-4'>
      <AdminPageHeader
        title='Delivery Zones'
        breadcrumbs={[
          { label: 'Admin', href: '/admin' },
          { label: 'Delivery Zones' },
        ]}
      />
      <div className='flex min-h-[400px] flex-col items-center justify-center rounded-lg border border-border bg-surface p-6 text-center shadow-sm'>
        <TbInfoCircle className='mx-auto size-12 text-ink-muted' />
        <h2 className='mt-4 text-lg font-semibold text-ink'>
          Delivery Zones & Shipping Configuration
        </h2>
        <p className='mt-2 max-w-sm text-sm text-ink-muted'>
          This section is reserved for editing regional delivery cost parameters
          and estimated shipping durations. Sourced from the delivery_zones
          table.
        </p>
      </div>
    </div>
  )
}
