'use client'

import React, { useCallback, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { AdminPagination } from '@/components/admin/adminPagination'
import { Button } from '@/components/ui/button'
import { useToastStore } from '@/store/toastStore'

import { TbTrash, TbDownload } from 'react-icons/tb'

import { deleteListingAction } from '@/lib/actions/listings'

import {
  triageListingColumns,
  activeListingColumns,
  type ListingRow,
} from './columns'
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

interface ListingsGridClientProps {
  data: ListingRow[]
  currentPage: number
  totalPages: number
  perPage: number
  searchValue: string
  currentView: string
}

export function ListingsGridClient({
  data,
  currentPage,
  totalPages,
  perPage,
  searchValue,
  currentView,
}: ListingsGridClientProps) {
  const router = useRouter()
  const [isMutationPending, startMutationTransition] = useTransition()
  const addToast = useToastStore(s => s.addToast)

  const [localSearch, setLocalSearch, isSearchPending] = useGridSearch({
    initialValue: searchValue,
  })
  const { rowSelection, setRowSelection, selectedRows, clearSelection } =
    useGridSelection(data, {
      clearTrigger: `${searchValue}|${currentView}`,
    })

  const handleRowDoubleClick = useCallback(
    (item: ListingRow) => {
      if (item.id) {
        router.push(`/admin/listings/${item.id}`)
      }
    },
    [router]
  )

  const handleDelete = async (items: ListingRow[]) => {
    if (items.length === 0) return
    const ids = items.map(item => item.id).filter((id): id is string => !!id)
    if (
      !confirm(
        `Are you sure you want to delete the ${items.length} selected listings?`
      )
    ) {
      return
    }

    startMutationTransition(async () => {
      try {
        await Promise.all(ids.map(id => deleteListingAction(id)))
        addToast({
          title: 'Bulk Action Successful',
          description: `Successfully deleted ${ids.length} listings.`,
          type: 'success',
        })
        clearSelection()
        router.refresh()
      } catch (err) {
        addToast({
          title: 'Bulk Action Failed',
          description:
            err instanceof Error
              ? err.message
              : 'An error occurred during deletion.',
          type: 'error',
        })
      }
    })
  }

  const handleExport = (items: ListingRow[]) => {
    if (items.length === 0) return

    exportToCsv(
      items,
      [
        'SKU',
        'Brand',
        'Product Name',
        'Storage',
        'Condition',
        'Price (KES)',
        'Cost (KES)',
        'Status',
      ],
      item => [
        item.sku || '',
        item.brand_name || '',
        item.product_name || '',
        item.storage || '',
        item.condition || '',
        item.price_kes || 0,
        item.cost_kes || 0,
        item.status || '',
      ],
      `listings_export_${Date.now()}.csv`
    )

    addToast({
      title: 'Export Completed',
      description: `Successfully exported ${items.length} listings to CSV.`,
      type: 'success',
    })
  }

  const selectedColumns =
    currentView === 'triage' ? triageListingColumns : activeListingColumns

  return (
    <div className='flex flex-col gap-6'>
      <AdminTableCard>
        <AdminTableToolbar
          searchElement={
            <GridSearchInput
              value={localSearch}
              onChange={setLocalSearch}
              placeholder='Search listings...'
              isPending={isSearchPending || isMutationPending}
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
          columns={selectedColumns}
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
        actions={[
          { label: 'Export', icon: TbDownload, onClick: handleExport },
          {
            label: 'Delete',
            icon: TbTrash,
            onClick: handleDelete,
            variant: 'danger',
          },
        ]}
      />
    </div>
  )
}
