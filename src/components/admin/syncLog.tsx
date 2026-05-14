import { Badge } from '@components/ui/badge'

interface SyncLogEntry {
  id: string
  triggered_by: string
  status: string
  rows_synced: number | null
  errors: unknown | null
  started_at: string
  completed_at: string | null
}

interface SyncLogProps {
  logs: SyncLogEntry[]
}

const statusVariants: Record<
  string,
  'success' | 'warning' | 'error' | 'default'
> = {
  success: 'success',
  partial: 'warning',
  error: 'error',
}

function formatDuration(startedAt: string, completedAt: string | null): string {
  if (!completedAt) return '—'
  const start = new Date(startedAt).getTime()
  const end = new Date(completedAt).getTime()
  const seconds = Math.round((end - start) / 1000)
  if (seconds < 60) return `${seconds}s`
  return `${Math.floor(seconds / 60)}m ${seconds % 60}s`
}

function countErrors(errors: unknown): number {
  if (Array.isArray(errors)) return errors.length
  return 0
}

const dateFormatter = new Intl.DateTimeFormat('en-KE', {
  timeZone: 'Africa/Nairobi',
  year: 'numeric',
  month: 'short',
  day: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
})

export function SyncLog({ logs }: SyncLogProps) {
  if (logs.length === 0) {
    return (
      <div className='rounded-lg border border-border bg-surface-variant p-4'>
        <p className='text-sm text-ink-muted'>No sync history yet.</p>
      </div>
    )
  }

  return (
    <div className='rounded-lg border border-border bg-surface-variant'>
      <table className='w-full text-left text-sm'>
        <thead>
          <tr className='border-b border-border bg-surface-variant'>
            <th className='px-4 py-3 font-medium text-ink-muted'>
              Triggered By
            </th>
            <th className='px-4 py-3 font-medium text-ink-muted'>Status</th>
            <th className='px-4 py-3 font-medium text-ink-muted'>
              Rows Synced
            </th>
            <th className='px-4 py-3 font-medium text-ink-muted'>Errors</th>
            <th className='px-4 py-3 font-medium text-ink-muted'>Started At</th>
            <th className='px-4 py-3 font-medium text-ink-muted'>Duration</th>
          </tr>
        </thead>
        <tbody>
          {logs.map(log => (
            <tr key={log.id} className='border-b border-border last:border-0'>
              <td className='px-4 py-3 font-mono text-xs text-ink'>
                {log.triggered_by.slice(0, 8)}…
              </td>
              <td className='px-4 py-3'>
                <Badge
                  variant={statusVariants[log.status] ?? 'default'}
                  size='sm'
                  className='capitalize'
                >
                  {log.status}
                </Badge>
              </td>
              <td className='px-4 py-3 text-ink'>{log.rows_synced ?? 0}</td>
              <td className='px-4 py-3 text-ink'>{countErrors(log.errors)}</td>
              <td className='px-4 py-3 text-ink'>
                {dateFormatter.format(new Date(log.started_at))}
              </td>
              <td className='px-4 py-3 text-ink'>
                {formatDuration(log.started_at, log.completed_at)}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
