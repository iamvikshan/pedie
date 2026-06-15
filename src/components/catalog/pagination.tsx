'use client'

import { Button } from '@components/ui/button'
import { useRouter, useSearchParams } from 'next/navigation'
import { TbChevronLeft, TbChevronRight } from 'react-icons/tb'

type PaginationProps = {
  currentPage: number
  totalPages: number
  categorySlug: string | null
}

export function Pagination({
  currentPage,
  totalPages,
  categorySlug,
}: PaginationProps) {
  const router = useRouter()
  const searchParams = useSearchParams()

  if (totalPages <= 1) return null

  const handlePageChange = (page: number) => {
    const params = new URLSearchParams(searchParams.toString())
    if (page === 1) {
      params.delete('page')
    } else {
      params.set('page', page.toString())
    }
    const paramsStr = params.toString()
    const basePath = categorySlug ? `/shop/${categorySlug}` : '/shop'
    router.push(paramsStr ? `${basePath}?${paramsStr}` : basePath)
  }

  // Generate page numbers to display
  const getPageNumbers = () => {
    const pages = []
    const maxVisible = 5

    if (totalPages <= maxVisible) {
      for (let i = 1; i <= totalPages; i++) pages.push(i)
    } else {
      if (currentPage <= 3) {
        for (let i = 1; i <= 4; i++) pages.push(i)
        pages.push('...')
        pages.push(totalPages)
      } else if (currentPage >= totalPages - 2) {
        pages.push(1)
        pages.push('...')
        for (let i = totalPages - 3; i <= totalPages; i++) pages.push(i)
      } else {
        pages.push(1)
        pages.push('...')
        pages.push(currentPage - 1)
        pages.push(currentPage)
        pages.push(currentPage + 1)
        pages.push('...')
        pages.push(totalPages)
      }
    }
    return pages
  }

  return (
    <div className='flex items-center justify-center gap-2 mt-12'>
      <Button
        variant='secondary'
        size='sm'
        disabled={currentPage === 1}
        onClick={() => {
          handlePageChange(currentPage - 1)
        }}
        className='flex items-center gap-1 px-3'
      >
        <TbChevronLeft className='h-4 w-4' />
        <span>Prev</span>
      </Button>

      <div className='flex items-center gap-1'>
        {getPageNumbers().map((page, index) => {
          const key =
            page === '...'
              ? `ellipsis-${index}-${currentPage}-${totalPages}`
              : `page-${page}`

          return page === '...' ? (
            <span key={key} className='px-3 py-2 text-ink-muted'>
              ...
            </span>
          ) : (
            <Button
              key={key}
              variant={currentPage === page ? 'premium' : 'ghost'}
              size='sm'
              onClick={() => {
                handlePageChange(page as number)
              }}
              className='w-9 h-9 p-0 rounded-full'
            >
              {page}
            </Button>
          )
        })}
      </div>

      <Button
        variant='secondary'
        size='sm'
        disabled={currentPage === totalPages}
        onClick={() => {
          handlePageChange(currentPage + 1)
        }}
        className='flex items-center gap-1 px-3'
      >
        <span>Next</span>
        <TbChevronRight className='h-4 w-4' />
      </Button>
    </div>
  )
}
