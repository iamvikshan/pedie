'use client'

import React, { useTransition } from 'react'
import { useRouter, useSearchParams, usePathname } from 'next/navigation'
import type { CatalogAsset } from './columns'
import { mediaColumns } from './columns'
import { AdminPagination } from '@/components/admin/adminPagination'
import { useGridSearch } from '@/hooks/useGridSearch'
import { useGridSelection } from '@/hooks/useGridSelection'
import { GridSearchInput } from '@/components/ui/inputs/gridSearchInput'
import { DataTable } from '@components/admin/dataTable'
import { GridBulkActionDock } from '@/components/admin/layout/gridBulkActionDock'
import {
  TbDownload,
  TbTrash,
  TbLayoutGrid,
  TbList,
  TbPhoto,
} from 'react-icons/tb'
import { exportToCsv } from '@/lib/utils/export'
import { useToastStore } from '@/store/toastStore'
import { Button } from '@/components/ui/button'
import { AssetCard } from '@/components/admin/media/assetCard'
import { EmptyState } from '@/components/ui/emptyState'
import { deleteMediaAction } from '@/lib/actions/media'
import Link from 'next/link'
import {
  AdminTableCard,
  AdminTableToolbar,
} from '@/components/admin/layout/adminPageLayout'

type MediaGridClientProps = {
  data: CatalogAsset[]
  currentPage: number
  totalPages: number
  perPage: number
  searchValue: string
  layout: 'grid' | 'table'
}

export function MediaGridClient({
  data,
  currentPage,
  totalPages,
  perPage,
  searchValue,
  layout,
}: MediaGridClientProps) {
  const router = useRouter()
  const pathname = usePathname()
  const searchParams = useSearchParams()
  const addToast = useToastStore(s => s.addToast)
  const [, startTransition] = useTransition()

  const [localSearch, setLocalSearch, isSearchPending] = useGridSearch({
    initialValue: searchValue,
  })

  const { rowSelection, setRowSelection, selectedRows, clearSelection } =
    useGridSelection(data, {
      clearTrigger: `${searchValue}|${layout}`,
    })

  const handleExport = (items: CatalogAsset[]) => {
    if (items.length === 0) return

    exportToCsv(
      items,
      ['Image Path', 'Entity Type', 'Consumer Count', 'Consumers'],
      item => [
        item.image_path,
        item.entity_type || '',
        item.consumer_count || 0,
        item.consumers?.join(', ') || '',
      ],
      `media_export_${Date.now()}.csv`
    )

    addToast({
      title: 'Export Completed',
      description: `Successfully exported ${items.length} media assets to CSV.`,
      type: 'success',
    })
  }

  const handleDelete = async (items: CatalogAsset[]) => {
    if (items.length === 0) return

    if (
      !confirm(
        `Are you sure you want to delete the ${items.length} selected assets? This will decouple them globally.`
      )
    ) {
      return
    }

    const results = await Promise.allSettled(
      items.map(item => deleteMediaAction(item.image_path))
    )
    const successCount = results.filter(r => r.status === 'fulfilled').length
    const failCount = results.filter(r => r.status === 'rejected').length

    if (failCount > 0) {
      console.error(
        'Some media deletions failed:',
        results.filter(r => r.status === 'rejected')
      )
      addToast({
        title: 'Bulk Delete Partial',
        description: `Deleted: ${successCount}, Failed: ${failCount}`,
        type: 'warning',
      })
    } else {
      addToast({
        title: 'Bulk Delete Successful',
        description: `Successfully deleted ${successCount} media assets.`,
        type: 'success',
      })
    }

    setRowSelection({})
    if (successCount > 0) {
      startTransition(() => {
        router.refresh()
      })
    }
  }

  // Build URLs for layout toggle links to preserve other search parameters
  const getLayoutUrl = (newLayout: 'grid' | 'table') => {
    const params = new URLSearchParams(searchParams.toString())
    params.set('layout', newLayout)
    return `${pathname}?${params.toString()}`
  }

  return (
    <div className='flex flex-col gap-6'>
      <AdminTableCard>
        <AdminTableToolbar
          searchElement={
            <GridSearchInput
              value={localSearch}
              onChange={setLocalSearch}
              placeholder='Search media assets...'
              isPending={isSearchPending}
            />
          }
          actionsElement={
            <div className='flex items-center gap-2'>
              {/* Layout Toggle Button Group */}
              <Link
                href={getLayoutUrl('grid')}
                className={`p-2 rounded-xl border transition-all ${
                  layout === 'grid'
                    ? 'bg-primary/10 border-primary/20 text-primary'
                    : 'border-border/50 bg-surface hover:bg-surface-variant/30 text-ink-muted'
                }`}
                title='Grid View'
              >
                <TbLayoutGrid className='h-4 w-4' />
              </Link>
              <Link
                href={getLayoutUrl('table')}
                className={`p-2 rounded-xl border transition-all ${
                  layout === 'table'
                    ? 'bg-primary/10 border-primary/20 text-primary'
                    : 'border-border/50 bg-surface hover:bg-surface-variant/30 text-ink-muted'
                }`}
                title='Table View'
              >
                <TbList className='h-4 w-4' />
              </Link>
              <Button
                variant='secondary'
                size='sm'
                onClick={() => {
                  handleExport(data)
                }}
              >
                Export
              </Button>
            </div>
          }
        />

        {data.length === 0 ? (
          <div className='p-8'>
            <EmptyState icon={TbPhoto} title='No Media Found' />
          </div>
        ) : layout === 'grid' ? (
          <div className='p-6'>
            <div className='grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-6'>
              {data.map((asset, index) => (
                <AssetCard key={`${asset.image_path}-${index}`} asset={asset} />
              ))}
            </div>
          </div>
        ) : (
          <DataTable
            columns={mediaColumns}
            data={data}
            rowSelection={rowSelection}
            onRowSelectionChange={setRowSelection}
          />
        )}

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
