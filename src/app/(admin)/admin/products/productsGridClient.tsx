'use client'

import { useRouter } from 'next/navigation'
import React, { useCallback, useState, useEffect } from 'react'
import { productColumns } from './columns'
import type { AdminProductGridRow } from '@data/admin'
import { AdminPagination } from '@/components/admin/adminPagination'
import { TbDownload, TbTrash } from 'react-icons/tb'
import { useGridSearch } from '@/hooks/useGridSearch'
import { GridSearchInput } from '@/components/ui/inputs/gridSearchInput'
import { DataTable } from '@components/admin/dataTable'
import { useToastStore } from '@/store/toastStore'
import { Button } from '@components/ui/button'
import { exportToCsv } from '@/lib/utils/export'
import { useGridSelection } from '@/hooks/useGridSelection'
import { GridBulkActionDock } from '@/components/admin/layout/gridBulkActionDock'
import {
  AdminTableCard,
  AdminTableToolbar,
} from '@/components/admin/layout/adminPageLayout'
import { useAdminOverlay } from '@/hooks/useAdminOverlay'
import { GlassModal } from '@/components/ui/glassModal'
import { ProductForm } from '@components/admin/productForm'
import type { Brand, Category } from '@app-types/product'
import type { ProductDataForm } from '@app-types/ui/components'
import { z } from 'zod'

const errorSchema = z.object({
  error: z.string().optional(),
})

type ProductsGridClientProps = {
  data: AdminProductGridRow[]
  currentPage: number
  totalPages: number
  perPage: number
  searchValue: string
  brands: Brand[]
  categories: Pick<Category, 'id' | 'name' | 'slug'>[]
}

export function ProductsGridClient({
  data,
  currentPage,
  totalPages,
  perPage,
  searchValue,
  brands,
  categories,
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

  const { editId, closeOverlay, openEdit } = useAdminOverlay()

  const [editProductData, setEditProductData] = useState<
    ProductDataForm | undefined
  >(undefined)
  const [loadingProduct, setLoadingProduct] = useState(false)

  // Fetch full details of the product being edited
  useEffect(() => {
    if (!editId) return

    let active = true
    const fetchProduct = async () => {
      setLoadingProduct(true)
      try {
        const res = await fetch(`/api/admin/products/${editId}`)
        if (!res.ok) throw new Error('Failed to fetch product')
        const fullProduct = (await res.json()) as ProductDataForm
        if (active) {
          setEditProductData(fullProduct)
        }
      } catch (err) {
        console.error(err)
        addToast({
          title: 'Error Loading Product',
          description: 'Could not load details for the selected product.',
          type: 'error',
        })
        closeOverlay('edit')
      } finally {
        if (active) {
          setLoadingProduct(false)
        }
      }
    }

    void fetchProduct()
    return () => {
      active = false
    }
  }, [editId, closeOverlay, addToast])

  const handleRowDoubleClick = useCallback(
    (product: AdminProductGridRow) => {
      if (product.id) {
        openEdit(product.id)
      }
    },
    [openEdit]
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
        item.id ?? '',
        item.name ?? '',
        item.slug ?? '',
        item.brand_name ?? '',
        item.min_price_kes ?? 0,
        item.max_price_kes ?? 0,
        item.active_listings ?? 0,
      ],
      `products_export_${Date.now().toString()}.csv`
    )

    addToast({
      title: 'Export Completed',
      description: `Successfully exported ${items.length.toString()} products to CSV.`,
      type: 'success',
    })
  }

  const handleDelete = async (items: AdminProductGridRow[]) => {
    if (items.length === 0) return
    const ids = items.map(item => item.id).filter((id): id is string => !!id)
    if (ids.length === 0) return

    if (
      !confirm(
        `Are you sure you want to delete the ${ids.length.toString()} selected products?`
      )
    ) {
      return
    }

    try {
      const responses = await Promise.all(
        ids.map(id => fetch(`/api/admin/products/${id}`, { method: 'DELETE' }))
      )
      const failed = responses.filter(r => !r.ok)
      if (failed.length > 0) {
        throw new Error(`${failed.length.toString()} deletion(s) failed`)
      }

      addToast({
        title: 'Bulk Action Successful',
        description: `Successfully deleted ${ids.length.toString()} products.`,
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

  const handleFormSubmit = async (formData: ProductDataForm) => {
    const isEdit = !!editId
    const url = isEdit ? `/api/admin/products/${editId}` : '/api/admin/products'
    const method = isEdit ? 'PUT' : 'POST'

    const res = await fetch(url, {
      method,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(formData),
    })

    if (!res.ok) {
      let message = `Failed to ${isEdit ? 'update' : 'create'} product`
      try {
        const parsed = errorSchema.parse(await res.json())
        message = parsed.error ?? message
      } catch {}
      throw new Error(message)
    }

    addToast({
      title: isEdit ? 'Product Updated' : 'Product Created',
      description: isEdit
        ? 'Product details have been saved.'
        : 'The product was successfully added to the catalog.',
      type: 'success',
    })

    closeOverlay(isEdit ? 'edit' : 'new')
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
              placeholder='Search products...'
              isPending={isPending}
            />
          }
          actionsElement={
            <>
              <Button
                variant='secondary'
                size='sm'
                onClick={() => {
                  handleExport(data)
                }}
              >
                Export
              </Button>
              <Button
                variant='premium'
                size='sm'
                href='/admin/new?type=product'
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

      {/* Glass Modal for Product Editing */}
      <GlassModal
        isOpen={!!editId}
        onClose={() => {
          closeOverlay('edit')
          setEditProductData(undefined)
        }}
        size='2xl'
        title='Edit Product'
        footer={
          <div className='flex items-center justify-end gap-3'>
            <button
              type='button'
              onClick={() => {
                closeOverlay('edit')
                setEditProductData(undefined)
              }}
              disabled={loadingProduct}
              className='h-10 px-4 rounded-xl text-sm font-semibold text-ink-muted border border-border/50 hover:bg-surface-variant hover:text-ink transition-colors disabled:opacity-50 cursor-pointer'
            >
              Cancel
            </button>
            <button
              type='submit'
              form='product-form'
              disabled={loadingProduct}
              className='h-10 px-5 rounded-xl text-sm font-bold bg-primary text-on-primary hover:bg-primary/95 transition-colors disabled:opacity-50 flex items-center justify-center cursor-pointer'
            >
              {loadingProduct ? 'Processing...' : 'Save Changes'}
            </button>
          </div>
        }
      >
        {editId && (loadingProduct || editProductData?.id !== editId) ? (
          <div className='flex justify-center py-12 text-ink-muted text-sm'>
            Loading product details...
          </div>
        ) : editId && editProductData ? (
          <ProductForm
            formId='product-form'
            mode='edit'
            initialData={editProductData}
            brands={brands}
            categories={categories}
            onSubmit={handleFormSubmit}
            hideSubmitButton
          />
        ) : null}
      </GlassModal>
    </div>
  )
}
