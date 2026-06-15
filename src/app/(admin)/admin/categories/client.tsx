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
import { useAdminOverlay } from '@/hooks/useAdminOverlay'
import { GlassModal } from '@/components/ui/glassModal'
import type { CategoryDataForm } from '@app-types/ui/components'

export function CategoriesClient({ categories }: CategoriesClientProps) {
  const router = useRouter()
  const addToast = useToastStore(s => s.addToast)
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [searchValue, setSearchValue] = useState('')

  const categoriesTyped = categories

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

  const { newType, editId, closeOverlay, openNew, openEdit } = useAdminOverlay()

  const editCategoryData = editId
    ? categoriesTyped.find(cat => cat.id === editId)
    : undefined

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

  const handleSubmit = async (data: CategoryDataForm) => {
    setIsLoading(true)
    setError(null)
    const isEdit = !!editId
    const url = isEdit
      ? `/api/admin/categories/${editId}`
      : '/api/admin/categories'
    const method = isEdit ? 'PUT' : 'POST'

    try {
      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data),
      })

      if (!res.ok) {
        let message = `Failed to ${isEdit ? 'update' : 'create'} category`
        try {
          const err = await res.json()
          message = err.error || message
        } catch {
          // Response was not JSON
        }
        setError(message)
        return
      }

      addToast({
        title: isEdit ? 'Category Updated' : 'Category Created',
        description: isEdit
          ? 'Category details have been saved.'
          : 'The category was successfully created.',
        type: 'success',
      })

      closeOverlay(isEdit ? 'edit' : 'new')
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
                onClick={() => {
                  handleExport(filteredCategories)
                }}
              >
                Export
              </Button>
              <Button
                type='button'
                onClick={() => {
                  openNew('category')
                }}
                disabled={isLoading}
                variant='premium'
                size='sm'
              >
                Add Category
              </Button>
            </div>
          }
        />
        <DataTable
          columns={categoryColumns as ColumnDef<Record<string, unknown>>[]}
          data={filteredCategories}
          rowSelection={rowSelection}
          onRowSelectionChange={setRowSelection}
          onRowDoubleClick={row => {
            if (row.id) openEdit(row.id as string)
          }}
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

      {/* Glass Modal for Category Creation & Editing */}
      <GlassModal
        isOpen={newType === 'category' || !!editId}
        onClose={() => {
          if (editId) {
            closeOverlay('edit')
          } else {
            closeOverlay('new')
          }
          setError(null)
        }}
        size='lg'
        title={editId ? 'Edit Category' : 'Create New Category'}
        footer={
          <div className='flex items-center justify-end gap-3'>
            <button
              type='button'
              onClick={() => {
                if (editId) {
                  closeOverlay('edit')
                } else {
                  closeOverlay('new')
                }
                setError(null)
              }}
              disabled={isLoading}
              className='h-10 px-4 rounded-xl text-sm font-semibold text-ink-muted border border-border/50 hover:bg-surface-variant hover:text-ink transition-colors disabled:opacity-50 cursor-pointer'
            >
              Cancel
            </button>
            <button
              type='submit'
              form='category-form'
              disabled={isLoading}
              className='h-10 px-5 rounded-xl text-sm font-bold bg-primary text-on-primary hover:bg-primary/95 transition-colors disabled:opacity-50 flex items-center justify-center cursor-pointer'
            >
              {isLoading
                ? 'Processing...'
                : editId
                  ? 'Save Changes'
                  : 'Create Category'}
            </button>
          </div>
        }
      >
        {error && (
          <Alert variant='error' className='mb-4'>
            {error}
          </Alert>
        )}
        {newType === 'category' || (editId && editCategoryData) ? (
          <CategoryForm
            formId='category-form'
            mode={editId ? 'edit' : 'create'}
            initialData={
              editCategoryData
                ? {
                    id: editCategoryData.id,
                    name: editCategoryData.name,
                    slug: editCategoryData.slug,
                    parent_id: editCategoryData.parent_id,
                    image_url: editCategoryData.image_url as string | null,
                    sort_order: editCategoryData.sort_order ?? 0,
                  }
                : undefined
            }
            categories={categories}
            onSubmit={handleSubmit}
            hideSubmitButton
          />
        ) : null}
      </GlassModal>
    </div>
  )
}
