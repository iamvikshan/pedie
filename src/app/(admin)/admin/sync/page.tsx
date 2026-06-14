import { SyncLog } from '@components/admin/syncLog'
import { SyncStatus } from '@components/admin/syncStatus'
import { getSyncHistory } from '@data/admin'
import { AdminPageHeader } from '@/components/admin/layout/adminPageLayout'

export default async function AdminSyncPage() {
  const history = await getSyncHistory()

  return (
    <div className='space-y-6'>
      <AdminPageHeader
        title='Google Sheets Sync'
        breadcrumbs={[{ label: 'Admin', href: '/admin' }, { label: 'Sync' }]}
      />
      <SyncStatus />
      <div>
        <h3 className='mb-3 text-lg font-medium text-ink'>Sync History</h3>
        <SyncLog
          logs={
            history as Array<{
              id: string
              triggered_by: string
              status: string
              rows_synced: number | null
              errors: unknown | null
              started_at: string
              completed_at: string | null
            }>
          }
        />
      </div>
    </div>
  )
}
