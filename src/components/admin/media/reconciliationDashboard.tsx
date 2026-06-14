'use client'

import { useState, useTransition } from 'react'
import {
  runMediaAuditAction,
  deleteOrphansAction,
} from '@/lib/actions/reconciliation'
import { type R2AssetMetadata } from '@/lib/utils/r2-edge'
import { EmptyState } from '@/components/ui/emptyState'
import { DataTable } from '@/components/admin/dataTable'
import { getMaintenanceColumns } from '@/app/(admin)/admin/media/maintenanceColumns'
import { TbCircleCheck, TbPhoto, TbRefresh, TbTrash } from 'react-icons/tb'
import { Button } from '@/components/ui/button'

export function ReconciliationDashboard() {
  const [orphans, setOrphans] = useState<R2AssetMetadata[]>([])
  const [lastRun, setLastRun] = useState<Date | null>(null)
  const [rowSelection, setRowSelection] = useState<Record<string, boolean>>({})

  const [isAuditing, startAuditTransition] = useTransition()
  const [isDeleting, startDeleteTransition] = useTransition()

  const runAudit = () => {
    startAuditTransition(async () => {
      try {
        const result = await runMediaAuditAction()
        setOrphans(result)
        setLastRun(new Date())
        setRowSelection({})
      } catch (err: unknown) {
        const message =
          err instanceof Error
            ? err.message
            : 'An error occurred during media audit'
        alert(message)
      }
    })
  }

  const handleDeleteSingle = async (key: string) => {
    try {
      const result = await deleteOrphansAction([key])
      if (result.success) {
        setOrphans(prev => prev.filter(item => item.key !== key))
        setRowSelection({})
      } else {
        alert('Failed to delete asset')
      }
    } catch (err: unknown) {
      const message =
        err instanceof Error ? err.message : 'Failed to delete asset'
      alert(message)
    }
  }

  // Map index-based row selection back to R2 asset keys
  const selectedKeys = Object.keys(rowSelection)
    .filter(indexStr => rowSelection[indexStr])
    .map(indexStr => orphans[Number(indexStr)]?.key)
    .filter((key): key is string => typeof key === 'string')

  const handleDeleteSelected = () => {
    if (selectedKeys.length === 0) return
    if (
      !confirm(
        `Are you sure you want to delete the ${selectedKeys.length} selected orphaned assets?`
      )
    ) {
      return
    }

    startDeleteTransition(async () => {
      try {
        const result = await deleteOrphansAction(selectedKeys)
        if (result.success) {
          setOrphans(prev =>
            prev.filter(item => !selectedKeys.includes(item.key))
          )
          setRowSelection({})
        }
      } catch (err: unknown) {
        const message =
          err instanceof Error
            ? err.message
            : 'Failed to delete selected assets'
        alert(message)
      }
    })
  }

  const columns = getMaintenanceColumns(handleDeleteSingle)

  return (
    <div className='space-y-6'>
      {/* Audit Trigger Header */}
      <div className='bg-surface border border-border/50 rounded-3xl p-6 shadow-sm flex flex-col md:flex-row md:items-center md:justify-between gap-4'>
        <div className='space-y-1'>
          <h3 className='text-base font-bold text-ink'>
            Media Reconciliation Engine
          </h3>
          <p className='text-xs text-ink-muted'>
            {lastRun
              ? `Last audited: ${lastRun.toLocaleTimeString()} (${orphans.length} orphans found)`
              : 'Audit not run in this session. Run an audit to hunt for orphaned media assets.'}
          </p>
        </div>
        <div className='flex items-center gap-3'>
          <Button
            onClick={runAudit}
            disabled={isAuditing}
            variant='primary'
            className='gap-2 shrink-0'
          >
            <TbRefresh
              className={`h-4 w-4 ${isAuditing ? 'animate-spin' : ''}`}
            />
            {isAuditing ? 'Auditing R2...' : 'Run System Audit'}
          </Button>
        </div>
      </div>

      {/* Main Content Area */}
      {isAuditing ? (
        <div className='flex flex-col items-center justify-center py-20 bg-surface border border-border/30 rounded-3xl space-y-4'>
          <TbRefresh className='h-10 w-10 text-primary animate-spin' />
          <p className='text-sm text-ink-muted font-medium'>
            Fetching active database keys and diffing Cloudflare R2 inventory...
          </p>
        </div>
      ) : lastRun === null ? (
        <EmptyState
          icon={TbPhoto}
          title='Audit Required'
          description="Click 'Run System Audit' above to query the catalog databases and identify orphaned storage assets."
        />
      ) : orphans.length === 0 ? (
        <EmptyState
          icon={TbCircleCheck}
          title='System Clean'
          description='Zero orphans detected. All media files in storage are correctly linked to active catalog entries.'
        />
      ) : (
        <div className='space-y-4'>
          {/* Bulk Action Bar */}
          {selectedKeys.length > 0 && (
            <div className='bg-error-bg/30 border border-error/20 rounded-2xl px-4 py-3 flex items-center justify-between animate-fade-in'>
              <span className='text-xs text-error font-semibold'>
                {selectedKeys.length} orphaned asset(s) selected
              </span>
              <Button
                onClick={handleDeleteSelected}
                disabled={isDeleting}
                variant='outline'
                className='border-error text-error hover:bg-error/10 gap-2 py-1 px-3 text-xs'
              >
                <TbTrash className='h-3.5 w-3.5' />
                {isDeleting ? 'Deleting...' : 'Delete Selected'}
              </Button>
            </div>
          )}

          {/* Orphans List Data Table */}
          <div className='rounded-lg border border-border/40 bg-surface shadow-sm overflow-hidden flex flex-col'>
            <DataTable
              columns={columns}
              data={orphans}
              currentPage={1}
              totalPages={1}
              perPage={orphans.length || 10}
              rowSelection={rowSelection}
              onRowSelectionChange={setRowSelection}
              emptyMessage='No orphans found'
            />
          </div>
        </div>
      )}
    </div>
  )
}
