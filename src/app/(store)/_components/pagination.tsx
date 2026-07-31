"use client"

import { Button } from "@/components/ui/button"
import { useRouter, useSearchParams, usePathname } from "next/navigation"
import { useCallback, useMemo } from "react"
import { IconChevronLeft, IconChevronRight } from "@tabler/icons-react"

type PaginationProps = {
  currentPage: number
  totalPages: number
}

type PageButtonProps = {
  page: number | string
  currentPage: number
  onClick: (page: number) => void
}

function PageButton({ page, currentPage, onClick }: PageButtonProps) {
  const handleClick = useCallback(() => {
    onClick(page as number)
  }, [page, onClick])

  const isCurrent = currentPage === page

  return (
    <Button
      variant={isCurrent ? "default" : "secondary"}
      size='icon-sm'
      onClick={handleClick}
      className='size-9 p-0 rounded-full font-semibold'
    >
      {page}
    </Button>
  )
}

export function Pagination({ currentPage, totalPages }: PaginationProps) {
  const router = useRouter()
  const searchParams = useSearchParams()
  const pathname = usePathname()

  const handlePageChange = useCallback(
    (page: number) => {
      const params = new URLSearchParams(searchParams.toString())
      if (page === 1) {
        params.delete("page")
      } else {
        params.set("page", page.toString())
      }
      const paramsStr = params.toString()
      const basePath = pathname
      router.push(paramsStr ? `${basePath}?${paramsStr}` : basePath)
    },
    [router, searchParams, pathname],
  )

  const handlePrev = useCallback(() => {
    handlePageChange(currentPage - 1)
  }, [currentPage, handlePageChange])

  const handleNext = useCallback(() => {
    handlePageChange(currentPage + 1)
  }, [currentPage, handlePageChange])

  if (totalPages <= 1) return null

  const pageNumbers = useMemo(() => {
    const pages = []
    const maxVisible = 5

    if (totalPages <= maxVisible) {
      for (let i = 1; i <= totalPages; i++) pages.push(i)
    } else {
      if (currentPage <= 3) {
        for (let i = 1; i <= 4; i++) pages.push(i)
        pages.push("...")
        pages.push(totalPages)
      } else if (currentPage >= totalPages - 2) {
        pages.push(1)
        pages.push("...")
        for (let i = totalPages - 3; i <= totalPages; i++) pages.push(i)
      } else {
        pages.push(1)
        pages.push("...")
        pages.push(currentPage - 1)
        pages.push(currentPage)
        pages.push(currentPage + 1)
        pages.push("...")
        pages.push(totalPages)
      }
    }
    return pages
  }, [currentPage, totalPages])

  return (
    <div className='flex items-center justify-center gap-2 mt-12'>
      <Button
        variant='secondary'
        size='sm'
        disabled={currentPage === 1}
        onClick={handlePrev}
        className='flex items-center gap-1 px-3'
      >
        <IconChevronLeft className='size-4' />
        <span>Prev</span>
      </Button>

      <div className='flex items-center gap-1'>
        {pageNumbers.map((page, index) => {
          const key =
            page === "..."
              ? `ellipsis-${index}-${currentPage}-${totalPages}`
              : `page-${page}`

          return page === "..." ? (
            <span key={key} className='px-3 py-2 text-muted-foreground'>
              ...
            </span>
          ) : (
            <PageButton
              key={key}
              page={page}
              currentPage={currentPage}
              onClick={handlePageChange}
            />
          )
        })}
      </div>

      <Button
        variant='secondary'
        size='sm'
        disabled={currentPage === totalPages}
        onClick={handleNext}
        className='flex items-center gap-1 px-3'
      >
        <span>Next</span>
        <IconChevronRight className='size-4' />
      </Button>
    </div>
  )
}
