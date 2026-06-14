import { AdminPageHeader } from '@/components/admin/layout/adminPageLayout'
import { TbFileImport } from 'react-icons/tb'

export const metadata = {
  title: 'Import Metadata | Admin',
  description: 'Track sheet and scraper imports.',
}

export default function AdminImportMetadataPage() {
  return (
    <div className='space-y-4'>
      <AdminPageHeader
        title='Import Metadata'
        breadcrumbs={[
          { label: 'Admin', href: '/admin' },
          { label: 'Import Metadata' },
        ]}
      />
      <div className='flex min-h-[400px] flex-col items-center justify-center rounded-lg border border-border bg-surface p-6 text-center shadow-sm'>
        <TbFileImport className='mx-auto size-12 text-ink-muted' />
        <h2 className='mt-4 text-lg font-semibold text-ink'>
          Import Metadata Logs
        </h2>
        <p className='mt-2 max-w-sm text-sm text-ink-muted'>
          This section displays log records tracking imports from external files
          and scrapers, preserving raw data payload origins. Sourced from the
          import_metadata table.
        </p>
      </div>
    </div>
  )
}
