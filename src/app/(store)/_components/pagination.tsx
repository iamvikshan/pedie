"use client"

import { Button } from "@components/ui/button"
import { useRouter, useSearchParams } from "next/navigation"
import { useCallback, useMemo } from "react"
import { TbChevronLeft, TbChevronRight } from "react-icons/tb"

import type { PublicCategoriesRow } from "@app-types/supazod"

type PaginationProps = {
  currentPage: number
  totalPages: number
  category_slug: PublicCategoriesRow["slug"] | null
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

  return (
    <Button
      variant={currentPage === page ? "premium" : "ghost"}
      size='sm'
      onClick={handleClick}
      className='w-9 h-9 p-0 rounded-full'
    >
      {page}
    </Button>
  )
}

export function Pagination({
  currentPage,
  totalPages,
  category_slug,
}: PaginationProps) {
  const router = useRouter()
  const searchParams = useSearchParams()

  const handlePageChange = useCallback(
    (page: number) => {
      const params = new URLSearchParams(searchParams.toString())
      if (page === 1) {
        params.delete("page")
      } else {
        params.set("page", page.toString())
      }
      const paramsStr = params.toString()
      const basePath = category_slug ? `/shop/${category_slug}` : "/shop"
      router.push(paramsStr ? `${basePath}?${paramsStr}` : basePath)
    },
    [router, searchParams, category_slug],
  )

  const handlePrev = useCallback(() => {
    handlePageChange(currentPage - 1)
  }, [currentPage, handlePageChange])

  const handleNext = useCallback(() => {
    handlePageChange(currentPage + 1)
  }, [currentPage, handlePageChange])

  if (totalPages <= 1) return null

  // Generate page numbers to display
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
        <TbChevronLeft className='h-4 w-4' />
        <span>Prev</span>
      </Button>

      <div className='flex items-center gap-1'>
        {pageNumbers.map((page, index) => {
          const key =
            page === "..."
              ? `ellipsis-${index}-${currentPage}-${totalPages}`
              : `page-${page}`

          return page === "..." ? (
            <span key={key} className='px-3 py-2 text-ink-muted'>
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
        <TbChevronRight className='h-4 w-4' />
      </Button>
    </div>
  )
}
