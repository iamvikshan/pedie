import { type ColumnDef } from '@tanstack/react-table'
import type { CustomerRow } from '@app-types/ui/admin'
import { createSelectColumn } from '@/components/admin/tableUtils'

export const customerColumns: ColumnDef<CustomerRow>[] = [
  createSelectColumn<CustomerRow>(),
  {
    id: 'customer',
    header: 'CUSTOMER',
    cell: ({ row }) => {
      const initial = row.original.first_name?.[0] || '?'
      return (
        <div className='flex items-center gap-3'>
          <div className='flex size-7 shrink-0 items-center justify-center rounded-sm bg-surface-variant text-[11px] font-bold uppercase text-ink-muted'>
            {initial}
          </div>
          <div className='flex flex-col'>
            <span className='text-sm font-medium text-ink'>
              {row.original.first_name} {row.original.last_name}
            </span>
            <span className='text-xs text-ink-muted'>{row.original.email}</span>
          </div>
        </div>
      )
    },
  },
  {
    accessorKey: 'role',
    header: 'ROLE',
    cell: ({ row }) => (
      <span className='inline-flex items-center rounded-sm border border-border/60 px-1.5 py-0.5 text-[11px] text-ink-muted capitalize'>
        {row.original.role || '—'}
      </span>
    ),
  },
  {
    accessorKey: 'phone',
    header: 'PHONE',
    cell: ({ row }) => {
      const phone = row.original.phone as string | null
      return (
        <span className='block tabular-nums text-sm text-ink-muted'>
          {phone || '—'}
        </span>
      )
    },
  },
]
