'use client'

import type { ColumnDef } from '@tanstack/react-table'
import Link from 'next/link'
import type { CustomerRow } from '@app-types/ui/admin'

export const customerColumns: ColumnDef<CustomerRow, unknown>[] = [
  {
    accessorKey: 'full_name',
    header: 'Name',
    cell: ({ row }) => {
      return (row.getValue('full_name') as string) ?? '—'
    },
  },
  {
    accessorKey: 'username',
    header: 'Username',
    cell: ({ row }) => {
      const username = row.getValue('username') as string | null
      return username ? (
        <span className='font-mono text-sm text-ink-muted'>@{username}</span>
      ) : (
        '\u2014'
      )
    },
  },
  {
    accessorKey: 'id',
    header: 'User ID',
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
    accessorKey: 'role',
    header: 'Role',
    cell: ({ row }) => {
      const role = (row.getValue('role') as string) ?? 'customer'
      const colors: Record<string, string> = {
        admin: 'bg-badge-premium/10 text-badge-premium',
        editor: 'bg-badge-good/10 text-badge-good',
        support: 'bg-primary/10 text-primary',
        customer: 'bg-info-bg text-info',
      }
      return (
        <span
          className={`inline-block rounded-full px-2 py-0.5 text-xs font-medium capitalize ${colors[role] ?? 'bg-surface-sunken text-ink-muted'}`}
        >
          {role}
        </span>
      )
    },
  },

  {
    accessorKey: 'phone',
    header: 'Phone',
    cell: ({ row }) => (row.getValue('phone') as string) ?? '—',
  },
  {
    accessorKey: 'created_at',
    header: 'Joined',
    cell: ({ row }) => {
      const date = row.getValue('created_at') as string | null
      return date ? new Date(date).toLocaleDateString() : '—'
    },
  },
  {
    id: 'actions',
    header: '',
    cell: ({ row }) => (
      <Link
        href={`/admin/customers/${row.original.id}`}
        className='text-sm text-primary hover:underline'
      >
        View
      </Link>
    ),
    enableSorting: false,
  },
]
