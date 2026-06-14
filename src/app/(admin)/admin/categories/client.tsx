'use client'

import { CategoryForm } from '@components/admin/categoryForm'
import { DataTable } from '@components/admin/dataTable'
import { Alert } from '@components/ui/alert'
import { Button } from '@components/ui/button'
import type { ColumnDef } from '@tanstack/react-table'
import { useRouter } from 'next/navigation'
import { useState } from 'react'
import { categoryColumns } from './columns'
import {
  AdminTableCard,
  AdminTableToolbar,
} from '@/components/admin/layout/adminPageLayout'
import { useGridSelection } from '@/hooks/useGridSelection'
import { GridBulkActionDock } from '@/components/admin/layout/gridBulkActionDock'
import { GridSearchInput } from '@/components/ui/inputs/gridSearchInput'
import { exportToCsv } from '@/lib/utils/export'
import { useToastStore } from '@/store/toastStore'
import { TbDownload, TbTrash } from 'react-icons/tb'
import type { CategoryRow, CategoriesClientProps } from '@app-types/ui/admin'

export function CategoriesClient({ categories }: CategoriesClientProps) {
  const router = useRouter()
  const addToast = useToastStore(s => s.addToast)
  const [showForm, setShowForm] = useState(false)
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [searchValue, setSearchValue] = useState('')

  const categoriesTyped = categories as unknown as CategoryRow[]

  const filteredCategories = categoriesTyped.filter(
    cat =>
      cat.name.toLowerCase().includes(searchValue.toLowerCase()) ||
      (cat.slug &&
        cat.slug.toLowerCase().includes(searchValue.toLowerCase())) ||
      (typeof cat.description === 'string' &&
        cat.description.toLowerCase().includes(searchValue.toLowerCase()))
  )

  const { rowSelection, setRowSelection, selectedRows, clearSelection } =
    useGridSelection(filteredCategories, {
      clearTrigger: searchValue,
    })

  const handleExport = (items: CategoryRow[]) => {
    if (items.length === 0) return

    exportToCsv(
      items,
      ['Category ID', 'Name', 'Slug', 'Description', 'Sort Order', 'Active'],
      item => [
        item.id,
        item.name || '',
        item.slug || '',
        (item.description as string) || '',
        item.sort_order || 0,
        item.is_active ? 'Yes' : 'No',
      ],
      `categories_export_${Date.now()}.csv`
    )

    addToast({
      title: 'Export Completed',
      description: `Successfully exported ${items.length} categories to CSV.`,
      type: 'success',
    })
  }

  const handleDelete = async (items: CategoryRow[]) => {
    if (items.length === 0) return

    if (
      !confirm(
        `Are you sure you want to delete the ${items.length} selected categories?`
      )
    ) {
      return
    }

    const results = await Promise.allSettled(
      items.map(async item => {
        const res = await fetch(`/api/admin/categories/${item.id}`, {
          method: 'DELETE',
        })
        if (!res.ok) {
          throw new Error(`Failed to delete category: ${item.id}`)
        }
        return item.id
      })
    )
    const successCount = results.filter(r => r.status === 'fulfilled').length
    const failCount = results.filter(r => r.status === 'rejected').length

    if (failCount > 0) {
      console.error(
        'Some category deletions failed:',
        results.filter(r => r.status === 'rejected')
      )
      addToast({
        title: 'Bulk Action Partial',
        description: `Successfully deleted ${successCount} categories. Failed: ${failCount}`,
        type: 'warning',
      })
    } else {
      addToast({
        title: 'Bulk Action Successful',
        description: `Successfully deleted ${successCount} categories.`,
        type: 'success',
      })
    }
    clearSelection()
    router.refresh()
  }

  const handleSubmit = async (data: Record<string, unknown>) => {
    setIsLoading(true)
    setError(null)
    try {
      const res = await fetch('/api/admin/categories', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data),
      })

      if (!res.ok) {
        let message = 'Failed to create category'
        try {
          const err = await res.json()
          message = err.error || 'Failed to create category'
        } catch {
          // Response was not JSON
        }
        setError(message)
        return
      }

      setShowForm(false)
      router.refresh()
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'An unexpected error occurred'
      )
    } finally {
      setIsLoading(false)
    }
  }

  return (
    <div className='flex flex-col gap-6'>
      <AdminTableCard>
        <AdminTableToolbar
          searchElement={
            <GridSearchInput
              value={searchValue}
              onChange={setSearchValue}
              placeholder='Search categories...'
            />
          }
          actionsElement={
            <div className='flex items-center gap-2'>
              <Button
                variant='secondary'
                size='sm'
                onClick={() => handleExport(filteredCategories)}
              >
                Export
              </Button>
              <Button
                type='button'
                onClick={() => setShowForm(!showForm)}
                disabled={isLoading}
                variant='premium'
                size='sm'
              >
                {showForm ? 'Cancel' : 'Add'}
              </Button>
            </div>
          }
        />
        <DataTable
          columns={
            categoryColumns as ColumnDef<Record<string, unknown>, unknown>[]
          }
          data={filteredCategories as unknown as Record<string, unknown>[]}
          rowSelection={rowSelection}
          onRowSelectionChange={setRowSelection}
        />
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

      {error && (
        <Alert variant='error' className='my-4'>
          {error}
        </Alert>
      )}

      {showForm && (
        <div className='max-w-xl rounded-lg border border-border bg-surface-variant p-6'>
          <CategoryForm categories={categories} onSubmit={handleSubmit} />
        </div>
      )}
    </div>
  )
}
