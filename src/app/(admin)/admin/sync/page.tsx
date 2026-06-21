import { SyncLog } from "@/app/(admin)/admin/sync/_components/sync-log"
import { SyncStatus } from "@/app/(admin)/admin/sync/_components/sync-status"
import { getSyncHistory } from "@data/admin"
import { AdminPageHeader } from "@/app/(admin)/admin/_components/admin-page-layout"

export default async function AdminSyncPage() {
  const history = await getSyncHistory()

  const syncLogs = history.map(log => {
    const details = (log.details as Record<string, unknown>) || {}
    return {
      id: log.id,
      triggered_by: log.triggered_by,
      status: log.status,
      rows_synced:
        typeof details.rows_synced === "number" ? details.rows_synced : null,
      errors: log.errors,
      started_at: log.created_at || new Date().toISOString(),
      completed_at: log.created_at,
    }
  })

  return (
    <div className='space-y-6'>
      <AdminPageHeader
        title='Google Sheets Sync'
        breadcrumbs={[{ label: "Admin", href: "/admin" }, { label: "Sync" }]}
      />
      <SyncStatus />
      <div>
        <h3 className='mb-3 text-lg font-medium text-ink'>Sync History</h3>
        <SyncLog logs={syncLogs} />
      </div>
    </div>
  )
}
