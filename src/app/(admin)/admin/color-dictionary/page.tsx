import { AdminPageHeader } from '@/components/admin/layout/adminPageLayout'
import { TbInfoCircle } from 'react-icons/tb'

export const metadata = {
  title: 'Color Dictionary | Admin',
  description: 'Manage marketing color name to UI hex mapping dictionary.',
}

export default function AdminColorDictionaryPage() {
  return (
    <div className='space-y-4'>
      <AdminPageHeader
        title='Color Dictionary'
        breadcrumbs={[
          { label: 'Admin', href: '/admin' },
          { label: 'Color Dictionary' },
        ]}
      />
      <div className='flex min-h-[400px] flex-col items-center justify-center rounded-lg border border-border bg-surface p-6 text-center shadow-sm'>
        <TbInfoCircle className='mx-auto size-12 text-ink-muted' />
        <h2 className='mt-4 text-lg font-semibold text-ink'>
          Color Dictionary Settings
        </h2>
        <p className='mt-2 max-w-sm text-sm text-ink-muted'>
          This section is reserved for editing marketing color strings (Space
          Black, Titanium Grey) and mapping them to UI display color hex codes.
          Sourced from the color_dictionary table.
        </p>
      </div>
    </div>
  )
}
