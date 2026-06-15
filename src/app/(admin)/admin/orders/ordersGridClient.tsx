'use client'

import React, { useCallback, useState, useEffect } from 'react'
import { useRouter, useSearchParams, usePathname } from 'next/navigation'
import type { OrderRow } from '@app-types/ui/admin'
import { orderColumns } from './columns'
import { AdminPagination } from '@/components/admin/adminPagination'
import { useGridSearch } from '@/hooks/useGridSearch'
import { useGridSelection } from '@/hooks/useGridSelection'
import { GridSearchInput } from '@/components/ui/inputs/gridSearchInput'
import { DataTable } from '@components/admin/dataTable'
import { GridBulkActionDock } from '@/components/admin/layout/gridBulkActionDock'
import { Dropdown } from '@/components/ui/inputs/dropdown'
import { TbDownload } from 'react-icons/tb'
import { exportToCsv } from '@/lib/utils/export'
import { useToastStore } from '@/store/toastStore'
import { Button } from '@/components/ui/button'
import {
  AdminTableCard,
  AdminTableToolbar,
} from '@/components/admin/layout/adminPageLayout'
import { useAdminOverlay } from '@/hooks/useAdminOverlay'
import { GlassDrawer } from '@/components/ui/glassDrawer'
import { OrderStatusUpdater } from '@/components/admin/orderStatusUpdater'
import { TrackingForm } from '@/components/admin/trackingForm'
import { OrderStatusTimeline } from '@components/orders/statusTimeline'
import { formatKes } from '@/lib/pricing'
import { formatUserName } from '@lib/utils/user'
import { formatDate } from '@/lib/format/date'

type OrderDetail = {
  order: {
    id: string
    status: string | null
    payment_method: string | null
    subtotal_kes: number
    shipping_fee_kes: number | null
    total_kes: number
    deposit_amount_kes: number | null
    balance_due_kes: number | null
    payment_ref: string | null
    shipping_address: unknown
    tracking_info: unknown
    notes: string | null
    created_at: string | null
  }
  items: {
    id: string
    listing_id: string
    unit_price_kes: number
    deposit_kes: number | null
    listing: {
      sku: string | null
      product: {
        name: string
        brand: {
          name: string
        } | null
      } | null
    } | null
  }[]
  customer: {
    id: string
    first_name: string | null
    last_name: string | null
    phone: string | null
  } | null
}

type OrdersGridClientProps = {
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

  const { editId, closeOverlay, openEdit } = useAdminOverlay()
  const [editOrderData, setEditOrderData] = useState<OrderDetail | undefined>(
    undefined
  )
  const [loadingOrder, setLoadingOrder] = useState(false)

  // Fetch full details of the order being edited
  useEffect(() => {
    if (!editId) return

    let active = true
    const fetchOrder = async () => {
      setLoadingOrder(true)
      try {
        const res = await fetch(`/api/admin/orders/${editId}`)
        if (!res.ok) throw new Error('Failed to fetch order details')
        const fullOrder = await res.json()
        if (active) {
          setEditOrderData(fullOrder)
        }
      } catch (err) {
        console.error(err)
        addToast({
          title: 'Error Loading Order',
          description: 'Could not load details for the selected order.',
          type: 'error',
        })
        closeOverlay('edit')
      } finally {
        if (active) {
          setLoadingOrder(false)
        }
      }
    }

    fetchOrder()
    return () => {
      active = false
    }
  }, [editId, closeOverlay, addToast])

  const handleRowDoubleClick = useCallback(
    (item: OrderRow) => {
      if (item.id) {
        openEdit(item.id)
      }
    },
    [openEdit]
  )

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
              <Dropdown
                value={statusValue}
                onChange={handleFilterChange}
                placeholder='All Statuses'
                options={[
                  { label: 'Pending', value: 'pending' },
                  { label: 'Confirmed', value: 'confirmed' },
                  { label: 'Processing', value: 'processing' },
                  { label: 'Shipped', value: 'shipped' },
                  { label: 'Delivered', value: 'delivered' },
                  { label: 'Cancelled', value: 'cancelled' },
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
          columns={orderColumns}
          data={data}
          rowSelection={rowSelection}
          onRowSelectionChange={setRowSelection}
          onRowDoubleClick={handleRowDoubleClick}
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

      {/* Glass Drawer for Order Operations */}
      <GlassDrawer
        isOpen={!!editId}
        onClose={() => {
          closeOverlay('edit')
          setEditOrderData(undefined)
        }}
        side='right'
        header={
          <div className='flex flex-col gap-0.5'>
            <span className='text-xs uppercase font-bold text-ink-muted'>
              Order Ledger
            </span>
            <h2 className='text-lg font-bold text-ink'>
              {editOrderData
                ? `Order #${editOrderData.order.id.slice(0, 8)}…`
                : 'Loading Order...'}
            </h2>
          </div>
        }
      >
        {editId && (loadingOrder || editOrderData?.order.id !== editId) ? (
          <div className='flex justify-center py-12 text-ink-muted text-sm'>
            Loading details...
          </div>
        ) : editOrderData ? (
          <div className='space-y-6'>
            {/* Status Timeline */}
            <OrderStatusTimeline
              status={editOrderData.order.status ?? 'pending'}
            />

            <div className='grid gap-6 md:grid-cols-2'>
              {/* Order Info Card */}
              <div className='rounded-3xl border border-border bg-surface-variant/40 p-5 space-y-4'>
                <h3 className='text-xs font-bold uppercase tracking-wider text-ink-muted'>
                  Order Information
                </h3>
                <dl className='space-y-3 text-sm'>
                  <div className='flex justify-between items-center border-b border-border/10 pb-2'>
                    <dt className='text-ink-muted'>Order ID</dt>
                    <dd className='font-mono text-xs text-ink'>
                      {editOrderData.order.id}
                    </dd>
                  </div>
                  <div className='flex justify-between items-center border-b border-border/10 pb-2'>
                    <dt className='text-ink-muted'>Status</dt>
                    <dd className='capitalize text-ink font-semibold'>
                      {editOrderData.order.status ?? 'pending'}
                    </dd>
                  </div>
                  <div className='flex justify-between items-center border-b border-border/10 pb-2'>
                    <dt className='text-ink-muted'>Payment Method</dt>
                    <dd className='uppercase text-ink font-semibold'>
                      {editOrderData.order.payment_method ?? '—'}
                    </dd>
                  </div>
                  <div className='flex justify-between items-center border-b border-border/10 pb-2'>
                    <dt className='text-ink-muted'>Subtotal</dt>
                    <dd className='text-ink'>
                      {formatKes(editOrderData.order.subtotal_kes)}
                    </dd>
                  </div>
                  <div className='flex justify-between items-center border-b border-border/10 pb-2'>
                    <dt className='text-ink-muted'>Shipping Fee</dt>
                    <dd className='text-ink'>
                      {formatKes(editOrderData.order.shipping_fee_kes ?? 0)}
                    </dd>
                  </div>
                  <div className='flex justify-between items-center border-b border-border/10 pb-2'>
                    <dt className='text-ink-muted'>Total</dt>
                    <dd className='font-bold text-ink'>
                      {formatKes(editOrderData.order.total_kes)}
                    </dd>
                  </div>
                  <div className='flex justify-between items-center border-b border-border/10 pb-2'>
                    <dt className='text-ink-muted'>Deposit</dt>
                    <dd className='text-ink'>
                      {formatKes(editOrderData.order.deposit_amount_kes ?? 0)}
                    </dd>
                  </div>
                  <div className='flex justify-between items-center border-b border-border/10 pb-2'>
                    <dt className='text-ink-muted'>Balance Due</dt>
                    <dd className='text-ink'>
                      {formatKes(editOrderData.order.balance_due_kes ?? 0)}
                    </dd>
                  </div>
                  {editOrderData.order.payment_ref && (
                    <div className='flex justify-between items-center border-b border-border/10 pb-2'>
                      <dt className='text-ink-muted'>Payment Ref</dt>
                      <dd className='font-mono text-xs text-ink'>
                        {editOrderData.order.payment_ref}
                      </dd>
                    </div>
                  )}
                  <div className='flex justify-between items-center'>
                    <dt className='text-ink-muted'>Created At</dt>
                    <dd className='text-ink'>
                      {editOrderData.order.created_at
                        ? formatDate(editOrderData.order.created_at, {
                            includeTime: true,
                          })
                        : '—'}
                    </dd>
                  </div>
                </dl>
              </div>

              {/* Customer & Address Card */}
              <div className='rounded-3xl border border-border bg-surface-variant/40 p-5 space-y-4'>
                <h3 className='text-xs font-bold uppercase tracking-wider text-ink-muted'>
                  Customer Details
                </h3>
                {editOrderData.customer ? (
                  <dl className='space-y-3 text-sm'>
                    <div className='flex justify-between items-center border-b border-border/10 pb-2'>
                      <dt className='text-ink-muted'>Name</dt>
                      <dd className='text-ink font-semibold'>
                        {formatUserName(
                          editOrderData.customer.first_name,
                          editOrderData.customer.last_name,
                          '—'
                        )}
                      </dd>
                    </div>
                    <div className='flex justify-between items-center border-b border-border/10 pb-2'>
                      <dt className='text-ink-muted'>Phone</dt>
                      <dd className='text-ink font-mono text-xs'>
                        {editOrderData.customer.phone ?? '—'}
                      </dd>
                    </div>
                    <div className='flex justify-between items-center'>
                      <dt className='text-ink-muted'>Customer ID</dt>
                      <dd className='font-mono text-xs text-ink-muted'>
                        {editOrderData.customer.id.slice(0, 8)}…
                      </dd>
                    </div>
                  </dl>
                ) : (
                  <p className='text-sm text-ink-muted'>Customer not found</p>
                )}

                {(() => {
                  const rawAddress = editOrderData.order.shipping_address
                  const isAddressObj =
                    typeof rawAddress === 'object' &&
                    rawAddress !== null &&
                    !Array.isArray(rawAddress)

                  const getField = (
                    raw: Record<string, unknown>,
                    key: string
                  ): string => {
                    return typeof raw[key] === 'string' ? String(raw[key]) : ''
                  }

                  const shippingAddress = isAddressObj
                    ? {
                        full_name: getField(
                          rawAddress as Record<string, unknown>,
                          'full_name'
                        ),
                        address: getField(
                          rawAddress as Record<string, unknown>,
                          'address'
                        ),
                        city: getField(
                          rawAddress as Record<string, unknown>,
                          'city'
                        ),
                        phone: getField(
                          rawAddress as Record<string, unknown>,
                          'phone'
                        ),
                      }
                    : null

                  return shippingAddress ? (
                    <div className='border-t border-border/10 pt-4 space-y-2'>
                      <h4 className='text-xs font-bold uppercase tracking-wider text-ink-muted'>
                        Shipping Address
                      </h4>
                      <div className='text-sm text-ink leading-relaxed space-y-0.5'>
                        {shippingAddress.full_name && (
                          <p className='font-semibold'>
                            {shippingAddress.full_name}
                          </p>
                        )}
                        {shippingAddress.address && (
                          <p>{shippingAddress.address}</p>
                        )}
                        {shippingAddress.city && <p>{shippingAddress.city}</p>}
                        {shippingAddress.phone && (
                          <p className='text-xs font-mono text-ink-muted mt-1'>
                            {shippingAddress.phone}
                          </p>
                        )}
                      </div>
                    </div>
                  ) : null
                })()}
              </div>
            </div>

            {/* Line Items Grid */}
            <div className='rounded-3xl border border-border bg-surface-variant/40 p-5 space-y-4'>
              <h3 className='text-xs font-bold uppercase tracking-wider text-ink-muted'>
                Line Items ({editOrderData.items.length})
              </h3>
              <div className='overflow-x-auto'>
                <table className='w-full text-left text-xs border-collapse'>
                  <thead>
                    <tr className='border-b border-border/30 pb-2'>
                      <th className='py-2 font-bold text-ink-muted uppercase'>
                        Listing SKU
                      </th>
                      <th className='py-2 font-bold text-ink-muted uppercase'>
                        Product Name
                      </th>
                      <th className='py-2 text-right font-bold text-ink-muted uppercase'>
                        Price
                      </th>
                      <th className='py-2 text-right font-bold text-ink-muted uppercase'>
                        Deposit
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {editOrderData.items.map(item => {
                      const listing = item.listing
                      const product = listing?.product
                      return (
                        <tr
                          key={item.id}
                          className='border-b border-border/10 last:border-0 hover:bg-surface-variant/10'
                        >
                          <td className='py-2 font-mono text-xs text-ink'>
                            {listing?.sku ?? item.listing_id}
                          </td>
                          <td className='py-2 text-ink'>
                            {product
                              ? `${product.brand?.name ?? ''} ${product.name}`.trim() ||
                                '—'
                              : '—'}
                          </td>
                          <td className='py-2 text-right font-semibold text-ink'>
                            {formatKes(item.unit_price_kes)}
                          </td>
                          <td className='py-2 text-right font-semibold text-ink-muted'>
                            {formatKes(item.deposit_kes ?? 0)}
                          </td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Status & Tracking Updaters */}
            <div className='grid gap-6 md:grid-cols-2'>
              <OrderStatusUpdater
                orderId={editOrderData.order.id}
                currentStatus={editOrderData.order.status ?? 'pending'}
                onStatusChanged={newStatus => {
                  setEditOrderData(prev =>
                    prev
                      ? { ...prev, order: { ...prev.order, status: newStatus } }
                      : undefined
                  )
                  router.refresh()
                }}
              />
              <TrackingForm
                orderId={editOrderData.order.id}
                initialTracking={
                  editOrderData.order.tracking_info &&
                  typeof editOrderData.order.tracking_info === 'object'
                    ? (editOrderData.order.tracking_info as Record<
                        string,
                        string
                      >)
                    : null
                }
                initialNotes={editOrderData.order.notes}
                onTrackingChanged={(newTrackingInfo, newNotes) => {
                  setEditOrderData(prev =>
                    prev
                      ? {
                          ...prev,
                          order: {
                            ...prev.order,
                            tracking_info: newTrackingInfo,
                            notes: newNotes,
                          },
                        }
                      : undefined
                  )
                  router.refresh()
                }}
              />
            </div>
          </div>
        ) : null}
      </GlassDrawer>
    </div>
  )
}
