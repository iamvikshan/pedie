'use client'

import React from 'react'
import type { SubscriberRow } from '@app-types/ui/admin'
import { newsletterColumns } from './columns'
import { AdminPagination } from '@/components/admin/adminPagination'
import { useGridSearch } from '@/hooks/useGridSearch'
import { useGridSelection } from '@/hooks/useGridSelection'
import { GridSearchInput } from '@/components/ui/inputs/gridSearchInput'
import { DataTable } from '@components/admin/dataTable'
import { GridBulkActionDock } from '@/components/admin/layout/gridBulkActionDock'
import { TbDownload } from 'react-icons/tb'
import { exportToCsv } from '@/lib/utils/export'
import { useToastStore } from '@/store/toastStore'
import { Button } from '@/components/ui/button'
import {
  AdminTableCard,
  AdminTableToolbar,
} from '@/components/admin/layout/adminPageLayout'

type NewsletterGridClientProps = {
  data: SubscriberRow[]
  currentPage: number
  totalPages: number
  perPage: number
  searchValue: string
}

export function NewsletterGridClient({
  data,
  currentPage,
  totalPages,
  perPage,
  searchValue,
}: NewsletterGridClientProps) {
  const addToast = useToastStore(s => s.addToast)

  const [localSearch, setLocalSearch, isSearchPending] = useGridSearch({
    initialValue: searchValue,
  })

  const { rowSelection, setRowSelection, selectedRows, clearSelection } =
    useGridSelection(data, {
      clearTrigger: searchValue,
    })

  const handleExport = (items: SubscriberRow[]) => {
    if (items.length === 0) return

    exportToCsv(
      items,
      ['Email', 'Subscribed At'],
      item => [
        item.email,
        item.created_at
          ? new Date(item.created_at).toLocaleString('en-KE', {
              timeZone: 'Africa/Nairobi',
            })
          : '',
      ],
      `newsletter_subscribers_export_${Date.now()}.csv`
    )

    addToast({
      title: 'Export Completed',
      description: `Successfully exported ${items.length} subscribers to CSV.`,
      type: 'success',
    })
  }

  return (
    <div className='flex flex-col gap-6'>
      <AdminTableCard>
        <AdminTableToolbar
          searchElement={
            <GridSearchInput
              value={localSearch}
              onChange={setLocalSearch}
              placeholder='Search subscribers...'
              isPending={isSearchPending}
            />
          }
          actionsElement={
            <Button
              variant='secondary'
              size='sm'
              onClick={() => {
                handleExport(data)
              }}
            >
              Export
            </Button>
          }
        />

        <DataTable
          columns={newsletterColumns}
          data={data}
          rowSelection={rowSelection}
          onRowSelectionChange={setRowSelection}
        />

        <div className='px-5 py-3 border-t border-border/40 bg-surface-variant/20 flex justify-end'>
          <AdminPagination
            currentPage={currentPage}
            totalPages={totalPages}
            perPage={perPage}
          />
        </div>
      </AdminTableCard>

      <GridBulkActionDock
        selectedItems={selectedRows}
        onClear={clearSelection}
        actions={[{ label: 'Export', icon: TbDownload, onClick: handleExport }]}
      />
    </div>
  )
}
