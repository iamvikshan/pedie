import type { ColumnDef } from '@tanstack/react-table'
import type { SubscriberRow } from '@app-types/ui/admin'
import { createSelectColumn } from '@/components/admin/tableUtils'

export const newsletterColumns: ColumnDef<SubscriberRow>[] = [
  createSelectColumn<SubscriberRow>(),
  {
    accessorKey: 'email',
    header: 'Email',
  },
  {
    accessorKey: 'created_at',
    header: 'Subscribed At',
    cell: ({ row }) => {
      const date = row.original.created_at
      return date
        ? new Date(date).toLocaleDateString('en-KE', {
            timeZone: 'Africa/Nairobi',
          })
        : '—'
    },
  },
]
