'use client'

import React, { useCallback } from 'react'
import { useRouter, useSearchParams, usePathname } from 'next/navigation'
import type { ReviewRow } from '@app-types/ui/admin'
import { reviewColumns } from './columns'
import { AdminPagination } from '@/components/admin/adminPagination'
import { useGridSearch } from '@/hooks/useGridSearch'
import { useGridSelection } from '@/hooks/useGridSelection'
import { GridSearchInput } from '@/components/ui/inputs/gridSearchInput'
import { DataTable } from '@components/admin/dataTable'
import { GridBulkActionDock } from '@/components/admin/layout/gridBulkActionDock'
import { Dropdown } from '@/components/ui/inputs/dropdown'
import { TbDownload, TbTrash } from 'react-icons/tb'
import { exportToCsv } from '@/lib/utils/export'
import { useToastStore } from '@/store/toastStore'
import { Button } from '@/components/ui/button'
import {
  AdminTableCard,
  AdminTableToolbar,
} from '@/components/admin/layout/adminPageLayout'

type ReviewsGridClientProps = {
  data: ReviewRow[]
  currentPage: number
  totalPages: number
  perPage: number
  searchValue: string
  ratingValue: string
}

export function ReviewsGridClient({
  data,
  currentPage,
  totalPages,
  perPage,
  searchValue,
  ratingValue,
}: ReviewsGridClientProps) {
  const router = useRouter()
  const pathname = usePathname()
  const searchParams = useSearchParams()
  const addToast = useToastStore(s => s.addToast)

  const [localSearch, setLocalSearch, isSearchPending] = useGridSearch({
    initialValue: searchValue,
  })

  const { rowSelection, setRowSelection, selectedRows, clearSelection } =
    useGridSelection(data, {
      clearTrigger: `${searchValue}|${ratingValue}`,
    })

  const handleRatingChange = useCallback(
    (value: string) => {
      const params = new URLSearchParams(searchParams.toString())
      if (value) {
        params.set('rating', value)
      } else {
        params.delete('rating')
      }
      params.set('page', '1')
      router.replace(`${pathname}?${params.toString()}`)
    },
    [router, pathname, searchParams]
  )

  const handleExport = (items: ReviewRow[]) => {
    if (items.length === 0) return

    exportToCsv(
      items,
      ['Review ID', 'Product ID', 'Rating', 'Title', 'Comment', 'Created At'],
      item => [
        item.id,
        (item.product_id as string) || '',
        item.rating || 0,
        item.title || '',
        (item.comment as string) || '',
        item.created_at || '',
      ],
      `reviews_export_${Date.now()}.csv`
    )

    addToast({
      title: 'Export Completed',
      description: `Successfully exported ${items.length} reviews to CSV.`,
      type: 'success',
    })
  }

  const handleDelete = async (items: ReviewRow[]) => {
    if (items.length === 0) return

    if (
      !confirm(
        `Are you sure you want to delete the ${items.length} selected reviews?`
      )
    ) {
      return
    }

    const results = await Promise.allSettled(
      items.map(async item => {
        const res = await fetch(`/api/admin/reviews?id=${item.id}`, {
          method: 'DELETE',
        })
        if (!res.ok) {
          throw new Error(`Failed to delete review: ${item.id}`)
        }
        return item.id
      })
    )
    const successCount = results.filter(r => r.status === 'fulfilled').length
    const failCount = results.filter(r => r.status === 'rejected').length

    if (failCount > 0) {
      console.error(
        'Some review deletions failed:',
        results.filter(r => r.status === 'rejected')
      )
      addToast({
        title: 'Bulk Action Partial',
        description: `Successfully deleted ${successCount} reviews. Failed: ${failCount}`,
        type: 'warning',
      })
    } else {
      addToast({
        title: 'Bulk Action Successful',
        description: `Successfully deleted ${successCount} reviews.`,
        type: 'success',
      })
    }
    clearSelection()
    router.refresh()
  }

  return (
    <div className='flex flex-col gap-6'>
      <AdminTableCard>
        <AdminTableToolbar
          searchElement={
            <GridSearchInput
              value={localSearch}
              onChange={setLocalSearch}
              placeholder='Search reviews...'
              isPending={isSearchPending}
            />
          }
          filterElement={
            <div className='flex items-center gap-2'>
              <Dropdown
                value={ratingValue}
                onChange={handleRatingChange}
                placeholder='All Ratings'
                options={[
                  { label: '5 Stars', value: '5' },
                  { label: '4 Stars', value: '4' },
                  { label: '3 Stars', value: '3' },
                  { label: '2 Stars', value: '2' },
                  { label: '1 Star', value: '1' },
                ]}
                className='w-48'
              />
            </div>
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
          columns={reviewColumns}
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
