'use client'

import type { DataTablePaginationProps } from '@app-types/ui/components'
import { Button } from '@components/ui/button'

const perPageOptions = [10, 20, 50]

export function DataTablePagination({
  currentPage,
  totalPages,
  perPage,
  onPageChange,
  onPerPageChange,
}: DataTablePaginationProps) {
  return (
    <div className='flex items-center justify-between px-2 py-4'>
      <div className='flex items-center gap-2 text-sm text-ink-muted'>
        <span>Rows per page</span>
        <select
          value={perPage}
          onChange={e => {
            onPerPageChange(Number(e.target.value))
          }}
          className='rounded border border-border bg-surface-variant px-2 py-1 text-ink'
          aria-label='Rows per page'
        >
          {perPageOptions.map(opt => (
            <option key={opt} value={opt}>
              {opt}
            </option>
          ))}
        </select>
      </div>
      <div className='flex items-center gap-2'>
        <span className='text-sm text-ink-muted'>
          Page {currentPage} of {totalPages || 1}
        </span>
        <Button
          type='button'
          variant='secondary'
          size='sm'
          onClick={() => {
            onPageChange(currentPage - 1)
          }}
          disabled={currentPage <= 1}
          aria-label='Previous page'
        >
          Previous
        </Button>
        <Button
          type='button'
          variant='secondary'
          size='sm'
          onClick={() => {
            onPageChange(currentPage + 1)
          }}
          disabled={currentPage >= totalPages}
          aria-label='Next page'
        >
          Next
        </Button>
      </div>
    </div>
  )
}
