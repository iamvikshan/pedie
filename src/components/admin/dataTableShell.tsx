'use client'

import { DataTable } from '@components/admin/dataTable'
import { DataTableToolbar } from '@components/admin/dataTableToolbar'
import { usePathname, useRouter, useSearchParams } from 'next/navigation'
import { useCallback } from 'react'
import type { DataTableShellProps } from '@app-types/ui/components'

export function DataTableShell<TData>({
  columns,
  data,
  totalPages,
  currentPage,
  perPage = 10,
  searchKey = 'search',
  searchPlaceholder = 'Search...',
  searchValue = '',
  filters,
  filterValues,
  emptyMessage,
  emptyHint,
  rowSelection,
  onRowSelectionChange,
}: DataTableShellProps<TData>) {
  const router = useRouter()
  const pathname = usePathname()
  const searchParams = useSearchParams()

  const createQueryString = useCallback(
    (updates: Record<string, string | null>) => {
      const params = new URLSearchParams(searchParams.toString())
      for (const [key, value] of Object.entries(updates)) {
        if (value === null || value === '') {
          params.delete(key)
        } else {
          params.set(key, value)
        }
      }
      return params.toString()
    },
    [searchParams]
  )

  const handlePageChange = useCallback(
    (page: number) => {
      const qs = createQueryString({ page: String(page) })
      router.push(`${pathname}?${qs}`)
    },
    [router, pathname, createQueryString]
  )

  const handlePerPageChange = useCallback(
    (newPerPage: number) => {
      const qs = createQueryString({
        limit: String(newPerPage),
        page: '1',
      })
      router.push(`${pathname}?${qs}`)
    },
    [router, pathname, createQueryString]
  )

  const handleSearchChange = useCallback(
    (value: string) => {
      const qs = createQueryString({
        [searchKey]: value || null,
        page: '1',
      })
      router.replace(`${pathname}?${qs}`)
    },
    [router, pathname, createQueryString, searchKey]
  )

  const handleFilterChange = useCallback(
    (key: string, value: string) => {
      const qs = createQueryString({
        [key]: value || null,
        page: '1',
      })
      router.replace(`${pathname}?${qs}`)
    },
    [router, pathname, createQueryString]
  )

  return (
    <div className='flex flex-col gap-2'>
      <div className='px-2'>
        <DataTableToolbar
          searchValue={searchValue}
          searchPlaceholder={searchPlaceholder}
          onSearchChange={handleSearchChange}
          filters={filters}
          filterValues={filterValues}
          onFilterChange={handleFilterChange}
        />
      </div>
      <DataTable
        columns={columns}
        data={data}
        totalPages={totalPages}
        currentPage={currentPage}
        perPage={perPage}
        onPageChange={handlePageChange}
        onPerPageChange={handlePerPageChange}
        emptyMessage={emptyMessage}
        emptyHint={emptyHint}
        rowSelection={rowSelection}
        onRowSelectionChange={onRowSelectionChange}
      />
    </div>
  )
}
