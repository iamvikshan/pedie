import { createSelectColumn } from "@/app/_admin/admin/_components/table-utils"
import type { Profile } from "@app-types/banned/crm"
import { type ColumnDef } from "@tanstack/react-table"

export const customerColumns: ColumnDef<Profile>[] = [
  createSelectColumn<Profile>(),
  {
    id: "customer",
    header: "CUSTOMER",
    cell: ({ row }) => {
      const initial = row.original.first_name?.[0] || "?"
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
    accessorKey: "role",
    header: "ROLE",
    cell: ({ row }) => (
      <span className='inline-flex items-center rounded-sm border border-border/60 px-1.5 py-0.5 text-[11px] text-ink-muted capitalize'>
        {row.original.role || "—"}
      </span>
    ),
  },
  {
    accessorKey: "phone",
    header: "PHONE",
    cell: ({ row }) => {
      const phone = row.original.phone
      return (
        <span className='block tabular-nums text-sm text-ink-muted'>
          {phone || "—"}
        </span>
      )
    },
  },
]
