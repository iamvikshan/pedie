'use client'

import React, { useCallback, useTransition, useState, useEffect } from 'react'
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
import { useAdminOverlay } from '@/hooks/useAdminOverlay'
import { GlassModal } from '@/components/ui/glassModal'
import { ListingForm } from '@/components/admin/listingForm'
import type { ListingDataForm } from '@app-types/ui/components'
import { SourcingTrigger } from '@/components/admin/pim/sourcingTrigger'
import { SourcingImporter } from '@/components/admin/pim/sourcingImporter'

type ListingsGridClientProps = {
  data: ListingRow[]
  currentPage: number
  totalPages: number
  perPage: number
  searchValue: string
  currentView: string
  products: {
    id: string
    name: string
    brand_id: string
    product_slug?: string
    brand_slug?: string
  }[]
}

export function ListingsGridClient({
  data,
  currentPage,
  totalPages,
  perPage,
  searchValue,
  currentView,
  products,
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

  const { newType, editId, closeOverlay, openNew, openEdit } = useAdminOverlay()

  const [editListingData, setEditListingData] = useState<
    ListingDataForm | undefined
  >(undefined)
  const [loadingListing, setLoadingListing] = useState(false)

  // Fetch full details of the listing being edited
  useEffect(() => {
    if (!editId) return

    let active = true
    const fetchListing = async () => {
      setLoadingListing(true)
      try {
        const res = await fetch(`/api/admin/listings/${editId}`)
        if (!res.ok) throw new Error('Failed to fetch listing')
        const fullListing = await res.json()
        if (active) {
          setEditListingData(fullListing)
        }
      } catch (err) {
        console.error(err)
        addToast({
          title: 'Error Loading Listing',
          description: 'Could not load details for the selected listing.',
          type: 'error',
        })
        closeOverlay('edit')
      } finally {
        if (active) {
          setLoadingListing(false)
        }
      }
    }

    fetchListing()
    return () => {
      active = false
    }
  }, [editId, closeOverlay, addToast])

  const handleRowDoubleClick = useCallback(
    (item: ListingRow) => {
      if (item.id) {
        openEdit(item.id)
      }
    },
    [openEdit]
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

  const handleFormSubmit = async (formData: ListingDataForm) => {
    const isEdit = !!editId
    const url = isEdit ? `/api/admin/listings/${editId}` : '/api/admin/listings'
    const method = isEdit ? 'PUT' : 'POST'

    const res = await fetch(url, {
      method,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(formData),
    })

    if (!res.ok) {
      let message = `Failed to ${isEdit ? 'update' : 'create'} listing`
      try {
        const err = await res.json()
        message = err.error || message
      } catch {}
      throw new Error(message)
    }

    addToast({
      title: isEdit ? 'Listing Updated' : 'Listing Created',
      description: isEdit
        ? 'Listing details have been saved.'
        : 'The listing was successfully created.',
      type: 'success',
    })

    closeOverlay(isEdit ? 'edit' : 'new')
    router.refresh()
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
              <SourcingTrigger />
              <Button
                variant='premium'
                size='sm'
                onClick={() => {
                  openNew('listing')
                }}
              >
                Add Listing
              </Button>
            </>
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

      {/* Glass Modal for Listing Creation & Editing */}
      <GlassModal
        isOpen={newType === 'listing' || !!editId}
        onClose={() => {
          if (editId) {
            closeOverlay('edit')
          } else {
            closeOverlay('new')
          }
          setEditListingData(undefined)
        }}
        size='2xl'
        title={editId ? 'Edit Listing' : 'Create New Listing'}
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
                setEditListingData(undefined)
              }}
              disabled={loadingListing}
              className='h-10 px-4 rounded-xl text-sm font-semibold text-ink-muted border border-border/50 hover:bg-surface-variant hover:text-ink transition-colors disabled:opacity-50 cursor-pointer'
            >
              Cancel
            </button>
            <button
              type='submit'
              form='listing-form'
              disabled={loadingListing}
              className='h-10 px-5 rounded-xl text-sm font-bold bg-primary text-on-primary hover:bg-primary/95 transition-colors disabled:opacity-50 flex items-center justify-center cursor-pointer'
            >
              {loadingListing
                ? 'Processing...'
                : editId
                  ? 'Save Changes'
                  : 'Create Listing'}
            </button>
          </div>
        }
      >
        {editId && (loadingListing || editListingData?.id !== editId) ? (
          <div className='flex justify-center py-12 text-ink-muted text-sm'>
            Loading listing details...
          </div>
        ) : newType === 'listing' || (editId && editListingData) ? (
          <ListingForm
            formId='listing-form'
            mode={editId ? 'edit' : 'create'}
            initialData={editId ? editListingData : undefined}
            products={products}
            onSubmit={handleFormSubmit}
            hideSubmitButton
          />
        ) : null}
      </GlassModal>

      {/* Glass Modal for Sourcing Hunt */}
      <SourcingImporter
        isOpen={newType === 'sourcing-hunt'}
        onClose={() => {
          closeOverlay('new')
        }}
        products={products
          .filter(p => !!p.product_slug && !!p.brand_slug)
          .map(p => ({
            id: p.id,
            name: p.name,
            product_slug: p.product_slug!,
            brand_slug: p.brand_slug!,
          }))}
      />
    </div>
  )
}
