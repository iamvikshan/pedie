import { type ColumnDef } from '@tanstack/react-table'
import { Checkbox } from '@/components/ui/inputs/checkbox'

/**
 * Creates a standard selection ColumnDef wired with our custom Checkbox primitive
 * for TanStack tables.
 */
export function createSelectColumn<T>(): ColumnDef<T> {
  return {
    id: 'select',
    header: ({ table }) => (
      <Checkbox
        checked={table.getIsAllPageRowsSelected()}
        onChange={table.getToggleAllPageRowsSelectedHandler()}
        aria-label='Select all'
      />
    ),
    cell: ({ row }) => (
      <Checkbox
        checked={row.getIsSelected()}
        onChange={row.getToggleSelectedHandler()}
        aria-label='Select row'
      />
    ),
    enableSorting: false,
    enableHiding: false,
  }
}
