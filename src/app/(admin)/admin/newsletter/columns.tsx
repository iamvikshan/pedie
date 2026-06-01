'use client'

import type { ColumnDef } from '@tanstack/react-table'
import type { SubscriberRow } from '@app-types/ui/admin'

export const newsletterColumns: ColumnDef<SubscriberRow, unknown>[] = [
  {
    accessorKey: 'email',
    header: 'Email',
  },
  {
    accessorKey: 'subscribed_at',
    header: 'Subscribed At',
    cell: ({ row }) => {
      const date = row.getValue('subscribed_at') as string | null
      return date
        ? new Date(date).toLocaleDateString('en-KE', {
            timeZone: 'Africa/Nairobi',
          })
        : '—'
    },
  },
]
