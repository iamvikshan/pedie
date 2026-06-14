import { AdminPageHeader } from '@/components/admin/layout/adminPageLayout'
import { TbInfoCircle } from 'react-icons/tb'

export const metadata = {
  title: 'Promotions | Admin',
  description: 'Manage marketing campaigns and promotion overrides.',
}

export default function AdminPromotionsPage() {
  return (
    <div className='space-y-4'>
      <AdminPageHeader
        title='Promotions'
        breadcrumbs={[
          { label: 'Admin', href: '/admin' },
          { label: 'Promotions' },
        ]}
      />
      <div className='flex min-h-[400px] flex-col items-center justify-center rounded-lg border border-border bg-surface p-6 text-center shadow-sm'>
        <TbInfoCircle className='mx-auto size-12 text-ink-muted' />
        <h2 className='mt-4 text-lg font-semibold text-ink'>
          Marketing & Promotions Panel
        </h2>
        <p className='mt-2 max-w-sm text-sm text-ink-muted'>
          This section will house coupon codes, automated checkout discounts,
          and dynamic campaign parameters. Sourced from the promotions table.
        </p>
      </div>
    </div>
  )
}
