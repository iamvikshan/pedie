'use client'

import React, { useCallback, useState, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { AdminPagination } from '@/components/admin/adminPagination'
import { Button } from '@/components/ui/button'
import { useToastStore } from '@/store/toastStore'

import { TbDownload } from 'react-icons/tb'

import { customerColumns } from './columns'
import type { CustomerRow } from '@app-types/ui/admin'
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
import { GlassDrawer } from '@/components/ui/glassDrawer'
import { CustomerRoleSwitcher } from '@/components/admin/customerRoleSwitcher'
import { formatKes } from '@/lib/pricing'
import { formatUserName } from '@/lib/utils/user'

type CustomerDetail = {
  profile: {
    id: string
    first_name: string | null
    last_name: string | null
    email: string | null
    phone: string | null
    role: string | null
    created_at: string | null
  }
  orders: {
    id: string
    status: string | null
    total_kes: number
    created_at: string | null
  }[]
}

type CustomersGridClientProps = {
  data: CustomerRow[]
  currentPage: number
  totalPages: number
  perPage: number
  searchValue: string
}

export function CustomersGridClient({
  data,
  currentPage,
  totalPages,
  perPage,
  searchValue,
}: CustomersGridClientProps) {
  const router = useRouter()
  const addToast = useToastStore(s => s.addToast)

  const [localSearch, setLocalSearch, isSearchPending] = useGridSearch({
    initialValue: searchValue,
  })
  const { rowSelection, setRowSelection, selectedRows, clearSelection } =
    useGridSelection(data, {
      clearTrigger: searchValue,
    })

  const { editId, closeOverlay, openEdit } = useAdminOverlay()
  const [editCustomerData, setEditCustomerData] = useState<
    CustomerDetail | undefined
  >(undefined)
  const [loadingCustomer, setLoadingCustomer] = useState(false)

  // Fetch full details of the customer being edited
  useEffect(() => {
    if (!editId) return

    let active = true
    const fetchCustomer = async () => {
      setLoadingCustomer(true)
      try {
        const res = await fetch(`/api/admin/customers/${editId}`)
        if (!res.ok) throw new Error('Failed to fetch customer details')
        const fullCustomer = await res.json()
        if (active) {
          setEditCustomerData(fullCustomer)
        }
      } catch (err) {
        console.error(err)
        addToast({
          title: 'Error Loading Customer',
          description: 'Could not load details for the selected customer.',
          type: 'error',
        })
        closeOverlay('edit')
      } finally {
        if (active) {
          setLoadingCustomer(false)
        }
      }
    }

    fetchCustomer()
    return () => {
      active = false
    }
  }, [editId, closeOverlay, addToast])

  const handleRowDoubleClick = useCallback(
    (item: CustomerRow) => {
      if (item.id) {
        openEdit(item.id)
      }
    },
    [openEdit]
  )

  const handleExport = (items: CustomerRow[]) => {
    if (items.length === 0) return

    exportToCsv(
      items,
      ['User ID', 'Name', 'Email', 'Role', 'Phone', 'Joined'],
      item => [
        item.id,
        `${item.first_name || ''} ${item.last_name || ''}`.trim(),
        item.email || '',
        item.role || '',
        (item.phone as string | null) || '',
        item.created_at || '',
      ],
      `customers_export_${Date.now()}.csv`
    )

    addToast({
      title: 'Export Completed',
      description: `Successfully exported ${items.length} customers to CSV.`,
      type: 'success',
    })
  }

  return (
    <div className='flex flex-col gap-6'>
      <AdminTableCard>
        <AdminTableToolbar
          searchElement={
            <GridSearchInput
              value={localSearch}
              onChange={setLocalSearch}
              placeholder='Search customers...'
              isPending={isSearchPending}
            />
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
          columns={customerColumns}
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
        actions={[{ label: 'Export', icon: TbDownload, onClick: handleExport }]}
      />

      {/* Glass Drawer for Customer Operations */}
      <GlassDrawer
        isOpen={!!editId}
        onClose={() => {
          closeOverlay('edit')
          setEditCustomerData(undefined)
        }}
        side='right'
        header={
          <div className='flex flex-col gap-0.5'>
            <span className='text-xs uppercase font-bold text-ink-muted'>
              Customer Ledger
            </span>
            <h2 className='text-lg font-bold text-ink'>
              {editCustomerData
                ? formatUserName(
                    editCustomerData.profile.first_name,
                    editCustomerData.profile.last_name,
                    'Unknown'
                  )
                : 'Loading Customer...'}
            </h2>
          </div>
        }
      >
        {editId &&
        (loadingCustomer || editCustomerData?.profile.id !== editId) ? (
          <div className='flex justify-center py-12 text-ink-muted text-sm'>
            Loading details...
          </div>
        ) : editCustomerData ? (
          <div className='space-y-6'>
            {/* Profile Info Card */}
            <div className='rounded-3xl border border-border bg-surface-variant/40 p-5 space-y-4'>
              <h3 className='text-xs font-bold uppercase tracking-wider text-ink-muted'>
                Profile Details
              </h3>
              <dl className='space-y-3 text-sm'>
                <div className='flex justify-between items-center border-b border-border/10 pb-2'>
                  <dt className='text-ink-muted'>Full Name</dt>
                  <dd className='font-semibold text-ink'>
                    {formatUserName(
                      editCustomerData.profile.first_name,
                      editCustomerData.profile.last_name,
                      'Unknown'
                    )}
                  </dd>
                </div>
                <div className='flex justify-between items-center border-b border-border/10 pb-2'>
                  <dt className='text-ink-muted'>Email Address</dt>
                  <dd className='text-ink font-mono text-xs'>
                    {editCustomerData.profile.email ?? '—'}
                  </dd>
                </div>
                <div className='flex justify-between items-center border-b border-border/10 pb-2'>
                  <dt className='text-ink-muted'>Phone Number</dt>
                  <dd className='text-ink font-mono text-xs'>
                    {editCustomerData.profile.phone ?? '—'}
                  </dd>
                </div>
                <div className='flex justify-between items-center border-b border-border/10 pb-2'>
                  <dt className='text-ink-muted'>Account Role</dt>
                  <dd className='capitalize text-ink font-semibold'>
                    {editCustomerData.profile.role ?? 'customer'}
                  </dd>
                </div>
                <div className='flex justify-between items-center'>
                  <dt className='text-ink-muted'>Date Joined</dt>
                  <dd className='text-ink'>
                    {editCustomerData.profile.created_at
                      ? new Date(
                          editCustomerData.profile.created_at
                        ).toLocaleDateString('en-KE', {
                          timeZone: 'Africa/Nairobi',
                        })
                      : '—'}
                  </dd>
                </div>
              </dl>
            </div>

            {/* Role Switcher */}
            <CustomerRoleSwitcher
              customerId={editCustomerData.profile.id}
              currentRole={editCustomerData.profile.role ?? 'customer'}
              onRoleChanged={newRole => {
                setEditCustomerData(prev =>
                  prev
                    ? { ...prev, profile: { ...prev.profile, role: newRole } }
                    : undefined
                )
                router.refresh()
              }}
            />

            {/* Recent Orders List */}
            <div className='rounded-3xl border border-border bg-surface-variant/40 p-5 space-y-4'>
              <h3 className='text-xs font-bold uppercase tracking-wider text-ink-muted'>
                Recent Orders
              </h3>
              {editCustomerData.orders.length === 0 ? (
                <p className='text-sm text-ink-muted py-2'>
                  No orders recorded yet.
                </p>
              ) : (
                <div className='overflow-x-auto'>
                  <table className='w-full text-left text-xs border-collapse'>
                    <thead>
                      <tr className='border-b border-border/30 pb-2'>
                        <th className='py-2 font-bold text-ink-muted uppercase'>
                          Order ID
                        </th>
                        <th className='py-2 font-bold text-ink-muted uppercase'>
                          Status
                        </th>
                        <th className='py-2 text-right font-bold text-ink-muted uppercase'>
                          Total
                        </th>
                        <th className='py-2 text-right font-bold text-ink-muted uppercase'>
                          Date
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {editCustomerData.orders.slice(0, 10).map(order => (
                        <tr
                          key={order.id}
                          className='border-b border-border/10 last:border-0 hover:bg-surface-variant/10'
                        >
                          <td className='py-2 font-mono'>
                            <span className='text-ink-muted'>
                              {order.id.slice(0, 8)}
                            </span>
                          </td>
                          <td className='py-2 capitalize font-semibold'>
                            <span
                              className={
                                order.status === 'delivered'
                                  ? 'text-success'
                                  : order.status === 'cancelled'
                                    ? 'text-error'
                                    : 'text-primary'
                              }
                            >
                              {order.status ?? 'pending'}
                            </span>
                          </td>
                          <td className='py-2 text-right font-semibold text-ink'>
                            {formatKes(order.total_kes)}
                          </td>
                          <td className='py-2 text-right text-ink-muted font-mono'>
                            {order.created_at
                              ? new Date(order.created_at).toLocaleDateString(
                                  'en-KE',
                                  {
                                    timeZone: 'Africa/Nairobi',
                                  }
                                )
                              : '—'}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        ) : null}
      </GlassDrawer>
    </div>
  )
}
