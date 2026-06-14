'use client'

import React, { useCallback } from 'react'
import { useRouter, useSearchParams, usePathname } from 'next/navigation'
import type { OrderRow } from '@app-types/ui/admin'
import { orderColumns } from './columns'
import { AdminPagination } from '@/components/admin/adminPagination'
import { useGridSearch } from '@/hooks/useGridSearch'
import { useGridSelection } from '@/hooks/useGridSelection'
import { GridSearchInput } from '@/components/ui/inputs/gridSearchInput'
import { DataTable } from '@components/admin/dataTable'
import { GridBulkActionDock } from '@/components/admin/layout/gridBulkActionDock'
import { Select } from '@/components/ui/inputs/select'
import { TbDownload } from 'react-icons/tb'
import { exportToCsv } from '@/lib/utils/export'
import { useToastStore } from '@/store/toastStore'
import { Button } from '@/components/ui/button'
import {
  AdminTableCard,
  AdminTableToolbar,
} from '@/components/admin/layout/adminPageLayout'

interface OrdersGridClientProps {
  data: OrderRow[]
  currentPage: number
  totalPages: number
  perPage: number
  searchValue: string
  statusValue: string
}

export function OrdersGridClient({
  data,
  currentPage,
  totalPages,
  perPage,
  searchValue,
  statusValue,
}: OrdersGridClientProps) {
  const router = useRouter()
  const pathname = usePathname()
  const searchParams = useSearchParams()
  const addToast = useToastStore(s => s.addToast)

  const [localSearch, setLocalSearch, isSearchPending] = useGridSearch({
    initialValue: searchValue,
  })

  const { rowSelection, setRowSelection, selectedRows, clearSelection } =
    useGridSelection(data, {
      clearTrigger: `${searchValue}|${statusValue}`,
    })

  const handleFilterChange = useCallback(
    (value: string) => {
      const params = new URLSearchParams(searchParams.toString())
      if (value) {
        params.set('status', value)
      } else {
        params.delete('status')
      }
      params.set('page', '1')
      router.replace(`${pathname}?${params.toString()}`)
    },
    [router, pathname, searchParams]
  )

  const handleExport = (items: OrderRow[]) => {
    if (items.length === 0) return

    try {
      exportToCsv(
        items,
        ['Order ID', 'Status', 'Payment Method', 'Total (KES)', 'Created At'],
        item => [
          item.id,
          item.status || '',
          item.payment_method || '',
          item.total_kes || 0,
          item.created_at || '',
        ],
        `orders_export_${Date.now()}.csv`
      )

      addToast({
        title: 'Export Completed',
        description: `Successfully exported ${items.length} orders to CSV.`,
        type: 'success',
      })
    } catch (err) {
      console.error('Failed to export orders:', err)
      addToast({
        title: 'Export Failed',
        description: 'An error occurred during file compilation.',
        type: 'error',
      })
    }
  }

  return (
    <div className='flex flex-col gap-6'>
      <AdminTableCard>
        <AdminTableToolbar
          searchElement={
            <GridSearchInput
              value={localSearch}
              onChange={setLocalSearch}
              placeholder='Search orders...'
              isPending={isSearchPending}
            />
          }
          filterElement={
            <div className='flex items-center gap-2'>
              <Select
                value={statusValue}
                onChange={e => handleFilterChange(e.target.value)}
                size='sm'
              >
                <option value=''>All Statuses</option>
                <option value='pending'>Pending</option>
                <option value='confirmed'>Confirmed</option>
                <option value='processing'>Processing</option>
                <option value='shipped'>Shipped</option>
                <option value='delivered'>Delivered</option>
                <option value='cancelled'>Cancelled</option>
              </Select>
            </div>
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
          columns={orderColumns}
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
