import { formatKes } from '@/lib/pricing'
import type { ColumnDef } from '@tanstack/react-table'
import { formatUserName } from '@lib/utils/user'
import Link from 'next/link'
import { createSelectColumn } from '@/components/admin/tableUtils'

import type { OrderRow } from '@app-types/ui/admin'

const statusColors: Record<string, string> = {
  pending: 'bg-warning-bg text-warning',
  confirmed: 'bg-info-bg text-info',
  processing: 'bg-badge-premium/10 text-badge-premium',
  shipped: 'bg-info-bg text-info',
  delivered: 'bg-success-bg text-success',
  cancelled: 'bg-error-bg text-error',
}

export const orderColumns: ColumnDef<OrderRow, unknown>[] = [
  createSelectColumn<OrderRow>(),
  {
    accessorKey: 'id',
    header: 'Order ID',
    cell: ({ row }) => {
      const id = row.getValue('id') as string
      return (
        <span className='font-mono text-sm' title={id}>
          {id.slice(0, 8)}…
        </span>
      )
    },
  },
  {
    id: 'customer',
    header: 'Customer',
    cell: ({ row }) => {
      const profile = row.original.profile
      if (!profile) return '—'
      return formatUserName(profile.first_name, profile.last_name, '—')
    },
  },
  {
    accessorKey: 'status',
    header: 'Status',
    cell: ({ row }) => {
      const status = (row.getValue('status') as string) ?? 'pending'
      return (
        <span
          className={`inline-block rounded-full px-2 py-0.5 text-xs font-medium capitalize ${statusColors[status] ?? ''}`}
        >
          {status}
        </span>
      )
    },
  },
  {
    accessorKey: 'payment_method',
    header: 'Payment',
    cell: ({ row }) => {
      const method = row.getValue('payment_method') as string | null
      return method ? method.toUpperCase() : '—'
    },
  },
  {
    accessorKey: 'total_kes',
    header: 'Total',
    cell: ({ row }) => formatKes(row.getValue('total_kes') as number),
  },
  {
    accessorKey: 'created_at',
    header: 'Created',
    cell: ({ row }) => {
      const date = row.getValue('created_at') as string | null
      return date
        ? new Date(date).toLocaleDateString('en-KE', {
            timeZone: 'Africa/Nairobi',
          })
        : '—'
    },
  },
  {
    id: 'actions',
    header: '',
    cell: ({ row }) => (
      <Link
        href={`/admin/orders/${row.original.id}`}
        className='text-sm text-primary hover:underline'
      >
        View
      </Link>
    ),
    enableSorting: false,
  },
]
