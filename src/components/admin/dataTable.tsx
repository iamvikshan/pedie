'use client'

import { DataTablePagination } from '@components/admin/dataTablePagination'
import {
  flexRender,
  getCoreRowModel,
  getSortedRowModel,
  type SortingState,
  useReactTable,
} from '@tanstack/react-table'
import { useState } from 'react'
import type { DataTableProps } from '@app-types/ui/components'

export function DataTable<TData, TValue>({
  columns,
  data,
  totalPages = 1,
  currentPage = 1,
  onPageChange,
  onPerPageChange,
  perPage = 10,
  emptyMessage = 'No results found',
  emptyHint = 'Adjust your filters or try different criteria.',
  rowSelection,
  onRowSelectionChange,
  onRowDoubleClick,
}: DataTableProps<TData, TValue>) {
  'use no memo'
  const [sorting, setSorting] = useState<SortingState>([])
  const [localRowSelection, setLocalRowSelection] = useState({})

  // eslint-disable-next-line react-hooks/incompatible-library
  const table = useReactTable({
    data,
    columns,
    state: {
      sorting,
      rowSelection: rowSelection ?? localRowSelection,
    },
    onSortingChange: setSorting,
    onRowSelectionChange: onRowSelectionChange ?? setLocalRowSelection,
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: getSortedRowModel(),
    enableRowSelection: true,
  })

  return (
    <div className='flex flex-col gap-4'>
      <div className='w-full'>
        <div className='custom-scrollbar w-full overflow-x-auto'>
          <table className='w-full text-left text-sm'>
            <thead>
              {table.getHeaderGroups().map(headerGroup => (
                <tr
                  key={headerGroup.id}
                  className='border-b border-border/40 bg-surface-variant/30'
                >
                  {headerGroup.headers.map(header => (
                    <th
                      key={header.id}
                      className='px-5 py-3 text-xs font-semibold uppercase tracking-wider text-ink-muted'
                      scope='col'
                      aria-sort={
                        header.column.getIsSorted() === 'asc'
                          ? 'ascending'
                          : header.column.getIsSorted() === 'desc'
                            ? 'descending'
                            : undefined
                      }
                      style={{
                        cursor: header.column.getCanSort()
                          ? 'pointer'
                          : 'default',
                      }}
                    >
                      {header.isPlaceholder ? null : header.column.getCanSort() ? (
                        <button
                          type='button'
                          className='inline-flex items-center gap-1.5 transition-colors hover:text-ink'
                          onClick={header.column.getToggleSortingHandler()}
                        >
                          {flexRender(
                            header.column.columnDef.header,
                            header.getContext()
                          )}
                          {header.column.getIsSorted() === 'asc' && (
                            <span className='text-primary'>↑</span>
                          )}
                          {header.column.getIsSorted() === 'desc' && (
                            <span className='text-primary'>↓</span>
                          )}
                        </button>
                      ) : (
                        flexRender(
                          header.column.columnDef.header,
                          header.getContext()
                        )
                      )}
                    </th>
                  ))}
                </tr>
              ))}
            </thead>
            <tbody className='divide-y divide-border/40'>
              {table.getRowModel().rows.length === 0 ? (
                <tr>
                  <td
                    colSpan={columns.length}
                    className='px-5 py-12 text-center text-ink-muted'
                  >
                    <div className='flex flex-col items-center justify-center gap-2'>
                      <span className='text-lg font-medium text-ink'>
                        {emptyMessage}
                      </span>
                      <span className='text-xs'>{emptyHint}</span>
                    </div>
                  </td>
                </tr>
              ) : (
                table.getRowModel().rows.map(row => (
                  <tr
                    key={row.id}
                    onDoubleClick={() => onRowDoubleClick?.(row.original)}
                    className='transition-colors hover:bg-surface-variant/30 cursor-pointer data-[state=selected]:bg-surface-variant/50'
                    data-state={row.getIsSelected() ? 'selected' : undefined}
                  >
                    {row.getVisibleCells().map(cell => (
                      <td key={cell.id} className='px-5 py-3.5 text-ink'>
                        {flexRender(
                          cell.column.columnDef.cell,
                          cell.getContext()
                        )}
                      </td>
                    ))}
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
      {onPageChange && (
        <div className='px-1'>
          <DataTablePagination
            currentPage={currentPage}
            totalPages={totalPages}
            perPage={perPage}
            onPageChange={onPageChange}
            onPerPageChange={onPerPageChange ?? (() => {})}
          />
        </div>
      )}
    </div>
  )
}
