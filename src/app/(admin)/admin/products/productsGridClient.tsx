'use client'

import { useRouter } from 'next/navigation'
import React, { useCallback } from 'react'
import { productColumns } from './columns'
import type { AdminProductGridRow } from '@data/admin'
import { AdminPagination } from '@/components/admin/adminPagination'
import { TbDownload, TbTrash } from 'react-icons/tb'
import { useGridSearch } from '@/hooks/useGridSearch'
import { GridSearchInput } from '@/components/ui/inputs/gridSearchInput'
import { DataTable } from '@components/admin/dataTable'
import { useToastStore } from '@/store/toastStore'
import { Button } from '@/components/ui/button'
import { exportToCsv } from '@/lib/utils/export'
import { useGridSelection } from '@/hooks/useGridSelection'
import { GridBulkActionDock } from '@/components/admin/layout/gridBulkActionDock'
import {
  AdminTableCard,
  AdminTableToolbar,
} from '@/components/admin/layout/adminPageLayout'

interface ProductsGridClientProps {
  data: AdminProductGridRow[]
  currentPage: number
  totalPages: number
  perPage: number
  searchValue: string
}

export function ProductsGridClient({
  data,
  currentPage,
  totalPages,
  perPage,
  searchValue,
}: ProductsGridClientProps) {
  const router = useRouter()
  const addToast = useToastStore(s => s.addToast)
  const [localSearch, setLocalSearch, isPending] = useGridSearch({
    initialValue: searchValue,
  })
  const { rowSelection, setRowSelection, selectedRows, clearSelection } =
    useGridSelection(data, {
      clearTrigger: searchValue,
    })

  const handleRowDoubleClick = useCallback(
    (product: AdminProductGridRow) => {
      router.push(`/admin/products/${product.id}`)
    },
    [router]
  )

  const handleExport = (items: AdminProductGridRow[]) => {
    if (items.length === 0) return

    exportToCsv(
      items,
      [
        'Product ID',
        'Name',
        'Slug',
        'Brand',
        'Min Price (KES)',
        'Max Price (KES)',
        'Active Listings',
      ],
      item => [
        item.id || '',
        item.name || '',
        item.slug || '',
        item.brand_name || '',
        item.min_price_kes || 0,
        item.max_price_kes || 0,
        item.active_listings || 0,
      ],
      `products_export_${Date.now()}.csv`
    )

    addToast({
      title: 'Export Completed',
      description: `Successfully exported ${items.length} products to CSV.`,
      type: 'success',
    })
  }

  const handleDelete = async (items: AdminProductGridRow[]) => {
    if (items.length === 0) return

    if (
      !confirm(
        `Are you sure you want to delete the ${items.length} selected products?`
      )
    ) {
      return
    }

    try {
      const responses = await Promise.all(
        items.map(item =>
          fetch(`/api/admin/products/${item.id}`, { method: 'DELETE' })
        )
      )
      const failed = responses.filter(r => !r.ok)
      if (failed.length > 0) {
        throw new Error(`${failed.length} deletion(s) failed`)
      }

      addToast({
        title: 'Bulk Action Successful',
        description: `Successfully deleted ${items.length} products.`,
        type: 'success',
      })
      clearSelection()
      router.refresh()
    } catch (err) {
      console.error('Failed to delete products:', err)
      addToast({
        title: 'Bulk Action Failed',
        description: 'An error occurred during deletion.',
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
              placeholder='Search products...'
              isPending={isPending}
            />
          }
          actionsElement={
            <>
              <Button
                variant='secondary'
                size='sm'
                onClick={() => handleExport(data)}
              >
                Export
              </Button>
              <Button
                variant='premium'
                size='sm'
                onClick={() => router.push('/admin/products/new')}
              >
                Add
              </Button>
            </>
          }
        />

        <DataTable
          columns={productColumns}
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
