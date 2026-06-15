'use client'

import { DataTable } from '@components/admin/dataTable'
import { Alert } from '@components/ui/alert'
import { Button } from '@components/ui/button'
import type { ColumnDef } from '@tanstack/react-table'
import { useRouter } from 'next/navigation'
import { useState } from 'react'
import { brandColumns } from './columns'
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
import type { BrandRow } from '@data/admin'
import { useAdminOverlay } from '@/hooks/useAdminOverlay'
import { GlassModal } from '@/components/ui/glassModal'
import { BrandForm } from '@/components/admin/brandForm'
import type { BrandDataForm } from '@app-types/ui/components'

type BrandsGridClientProps = {
  data: BrandRow[]
}

export function BrandsGridClient({ data }: BrandsGridClientProps) {
  const router = useRouter()
  const addToast = useToastStore(s => s.addToast)
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [searchValue, setSearchValue] = useState('')

  const filteredBrands = data.filter(
    b =>
      b.name.toLowerCase().includes(searchValue.toLowerCase()) ||
      (b.slug && b.slug.toLowerCase().includes(searchValue.toLowerCase())) ||
      (b.website && b.website.toLowerCase().includes(searchValue.toLowerCase()))
  )

  const { rowSelection, setRowSelection, selectedRows, clearSelection } =
    useGridSelection(filteredBrands, {
      clearTrigger: searchValue,
    })

  const { newType, editId, closeOverlay, openNew, openEdit } = useAdminOverlay()

  const editBrandData = editId ? data.find(b => b.id === editId) : undefined

  const handleExport = (items: BrandRow[]) => {
    if (items.length === 0) return

    exportToCsv(
      items,
      [
        'Brand ID',
        'Name',
        'Slug',
        'Logo URL',
        'Website',
        'Sort Order',
        'Active',
      ],
      item => [
        item.id,
        item.name || '',
        item.slug || '',
        item.logo || '',
        item.website || '',
        item.sort_order || 0,
        item.is_active ? 'Yes' : 'No',
      ],
      `brands_export_${Date.now()}.csv`
    )

    addToast({
      title: 'Export Completed',
      description: `Successfully exported ${items.length} brands to CSV.`,
      type: 'success',
    })
  }

  const handleDelete = async (items: BrandRow[]) => {
    if (items.length === 0) return

    if (
      !confirm(
        `Are you sure you want to delete the ${items.length} selected brands?`
      )
    ) {
      return
    }

    try {
      await Promise.all(
        items.map(async item => {
          const res = await fetch(`/api/admin/brands/${item.id}`, {
            method: 'DELETE',
          })
          if (!res.ok) {
            throw new Error(`Failed to delete brand with ID: ${item.id}`)
          }
          return res
        })
      )
      addToast({
        title: 'Bulk Action Successful',
        description: `Successfully deleted ${items.length} brands.`,
        type: 'success',
      })
      setRowSelection({})
      router.refresh()
    } catch (err) {
      console.error('Failed to delete brands:', err)
      addToast({
        title: 'Bulk Action Failed',
        description: 'An error occurred during deletion.',
        type: 'error',
      })
    }
  }

  const handleSubmit = async (formData: BrandDataForm) => {
    setIsLoading(true)
    setError(null)
    const isEdit = !!editId
    const url = isEdit ? `/api/admin/brands/${editId}` : '/api/admin/brands'
    const method = isEdit ? 'PUT' : 'POST'

    try {
      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(formData),
      })

      if (!res.ok) {
        let message = `Failed to ${isEdit ? 'update' : 'create'} brand`
        try {
          const err = await res.json()
          message = err.error || message
        } catch {
          // not json
        }
        setError(message)
        return
      }

      addToast({
        title: isEdit ? 'Brand Updated' : 'Brand Created',
        description: isEdit
          ? 'Brand details have been saved.'
          : 'The brand was successfully created.',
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
              placeholder='Search brands...'
            />
          }
          actionsElement={
            <div className='flex items-center gap-2'>
              <Button
                variant='secondary'
                size='sm'
                onClick={() => {
                  handleExport(filteredBrands)
                }}
              >
                Export
              </Button>
              <Button
                type='button'
                onClick={() => {
                  openNew('brand')
                }}
                disabled={isLoading}
                variant='premium'
                size='sm'
              >
                Add Brand
              </Button>
            </div>
          }
        />
        <DataTable
          columns={brandColumns as ColumnDef<Record<string, unknown>>[]}
          data={filteredBrands}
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

      {/* Glass Modal for Brand Creation & Editing */}
      <GlassModal
        isOpen={newType === 'brand' || !!editId}
        onClose={() => {
          if (editId) {
            closeOverlay('edit')
          } else {
            closeOverlay('new')
          }
          setError(null)
        }}
        size='lg'
        title={editId ? 'Edit Brand' : 'Create New Brand'}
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
              form='brand-form'
              disabled={isLoading}
              className='h-10 px-5 rounded-xl text-sm font-bold bg-primary text-on-primary hover:bg-primary/95 transition-colors disabled:opacity-50 flex items-center justify-center cursor-pointer'
            >
              {isLoading
                ? 'Processing...'
                : editId
                  ? 'Save Changes'
                  : 'Create Brand'}
            </button>
          </div>
        }
      >
        {error && (
          <Alert variant='error' className='mb-4'>
            {error}
          </Alert>
        )}
        {newType === 'brand' || (editId && editBrandData) ? (
          <BrandForm
            formId='brand-form'
            mode={editId ? 'edit' : 'create'}
            initialData={
              editBrandData
                ? {
                    id: editBrandData.id,
                    name: editBrandData.name,
                    slug: editBrandData.slug,
                    logo: editBrandData.logo,
                    website: editBrandData.website,
                    sort_order: editBrandData.sort_order,
                  }
                : undefined
            }
            onSubmit={handleSubmit}
            hideSubmitButton
          />
        ) : null}
      </GlassModal>
    </div>
  )
}
