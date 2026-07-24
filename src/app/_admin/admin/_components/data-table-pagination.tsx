"use client"

import type { DataTablePaginationProps } from "@app-types/ui/components"
import { Button } from "@components/ui/button"
import { Dropdown } from "@components/ui/inputs/dropdown"

const perPageOptions = [
  { label: "10", value: "10" },
  { label: "20", value: "20" },
  { label: "50", value: "50" },
]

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
        <Dropdown
          options={perPageOptions}
          value={String(perPage)}
          onChange={val => {
            onPerPageChange(Number(val))
          }}
          className='w-20'
        />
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
