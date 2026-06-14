'use client'

import React, { useCallback } from 'react'
import { useRouter } from 'next/navigation'
import { AdminPagination } from '@/components/admin/adminPagination'
import { Button } from '@/components/ui/button'
import { useToastStore } from '@/store/toastStore'

import { TbDownload } from 'react-icons/tb'

import { customerColumns } from './columns'
import type { CustomerRow } from '@app-types/ui/admin'
import { useGridSearch } from '@/hooks/useGridSearch'
import { GridSearchInput } from '@/components/ui/inputs/gridSearchInput'
import { DataTable } from '@components/admin/dataTable'
import { exportToCsv } from '@/lib/utils/export'
import { useGridSelection } from '@/hooks/useGridSelection'
import { GridBulkActionDock } from '@/components/admin/layout/gridBulkActionDock'
import {
  AdminTableCard,
  AdminTableToolbar,
} from '@/components/admin/layout/adminPageLayout'

interface CustomersGridClientProps {
  data: CustomerRow[]
  currentPage: number
  totalPages: number
  perPage: number
  searchValue: string
}

export function CustomersGridClient({
  data,
  currentPage,
  totalPages,
  perPage,
  searchValue,
}: CustomersGridClientProps) {
  const router = useRouter()
  const addToast = useToastStore(s => s.addToast)

  const [localSearch, setLocalSearch, isSearchPending] = useGridSearch({
    initialValue: searchValue,
  })
  const { rowSelection, setRowSelection, selectedRows, clearSelection } =
    useGridSelection(data, {
      clearTrigger: searchValue,
    })

  const handleRowDoubleClick = useCallback(
    (item: CustomerRow) => {
      if (item.id) {
        router.push(`/admin/customers/${item.id}`)
      }
    },
    [router]
  )

  const handleExport = (items: CustomerRow[]) => {
    if (items.length === 0) return

    exportToCsv(
      items,
      ['User ID', 'Name', 'Email', 'Role', 'Phone', 'Joined'],
      item => [
        item.id,
        `${item.first_name || ''} ${item.last_name || ''}`.trim(),
        item.email || '',
        item.role || '',
        (item.phone as string | null) || '',
        item.created_at || '',
      ],
      `customers_export_${Date.now()}.csv`
    )

    addToast({
      title: 'Export Completed',
      description: `Successfully exported ${items.length} customers to CSV.`,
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
              placeholder='Search customers...'
              isPending={isSearchPending}
            />
          }
          actionsElement={
            <Button
              variant='secondary'
              size='sm'
              onClick={() => handleExport(data)}
            >
              Export
            </Button>
          }
        />

        <DataTable
          columns={customerColumns}
          data={data}
          rowSelection={rowSelection}
          onRowSelectionChange={setRowSelection}
          onRowDoubleClick={handleRowDoubleClick}
        />

        {/* Footer Row */}
        <div className='px-5 py-3 border-t border-border/40 bg-surface-variant/20 flex justify-end'>
          <AdminPagination
            currentPage={currentPage}
            totalPages={totalPages}
            perPage={perPage}
          />
        </div>
      </AdminTableCard>

      {/* Floating Bulk Action Dock */}
      <GridBulkActionDock
        selectedItems={selectedRows}
        onClear={clearSelection}
        actions={[{ label: 'Export', icon: TbDownload, onClick: handleExport }]}
      />
    </div>
  )
}
