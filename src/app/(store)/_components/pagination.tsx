"use client"

import { useRouter, useSearchParams, usePathname } from "next/navigation"
import { useCallback, useMemo } from "react"
import {
  Pagination as PaginationNav,
  PaginationContent,
  PaginationEllipsis,
  PaginationItem,
  PaginationLink,
  PaginationNext,
  PaginationPrevious,
} from "@components/ui/pagination"

type PaginationProps = {
  currentPage: number
  totalPages: number
}

/** Page count below which every page gets its own slot, with no ellipsis. */
const MAX_VISIBLE = 5

/**
 * The page list, collapsing the middle with `null` ellipsis markers.
 *
 * A plain function rather than a hook body, so it can be computed before the
 * component decides whether to render anything — see the note below.
 */
export function pageList(
  currentPage: number,
  totalPages: number,
): (number | null)[] {
  if (totalPages <= MAX_VISIBLE) {
    return Array.from({ length: totalPages }, (_, i) => i + 1)
  }
  if (currentPage <= 3) {
    return [1, 2, 3, 4, null, totalPages]
  }
  if (currentPage >= totalPages - 2) {
    return [1, null, totalPages - 3, totalPages - 2, totalPages - 1, totalPages]
  }
  return [
    1,
    null,
    currentPage - 1,
    currentPage,
    currentPage + 1,
    null,
    totalPages,
  ]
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
      router.push(paramsStr ? `${pathname}?${paramsStr}` : pathname)
    },
    [router, searchParams, pathname],
  )

  const handlePrev = useCallback(() => {
    const prevPage = Math.max(
      1,
      Math.min(currentPage - 1, Math.max(1, totalPages)),
    )
    handlePageChange(prevPage)
  }, [currentPage, totalPages, handlePageChange])

  const handleNext = useCallback(() => {
    handlePageChange(currentPage + 1)
  }, [currentPage, handlePageChange])

  // EVERY HOOK RUNS BEFORE ANY EARLY RETURN, and the ordering is load-bearing.
  // React counts hooks per render, so a `useMemo` placed below the
  // `if (totalPages <= 1) return null` further down makes the count depend on
  // `totalPages`: a list narrowing from several pages to one — any filter or
  // search that trims the results — then throws "Rendered more hooks than
  // during the previous render". The lint config carries no react-hooks plugin,
  // so `pagination.test.tsx` is what holds this.
  const effectiveTotalPages =
    totalPages <= 1 && currentPage > 1 ? 1 : totalPages
  const pages = useMemo(
    () => pageList(currentPage, effectiveTotalPages),
    [currentPage, effectiveTotalPages],
  )

  if (totalPages <= 1 && currentPage <= 1) return null

  const atStart = currentPage === 1
  const atEnd = currentPage >= totalPages

  return (
    <PaginationNav className='mt-12'>
      <PaginationContent>
        <PaginationItem>
          <PaginationPrevious
            onClick={handlePrev}
            aria-disabled={atStart}
            className={atStart ? "pointer-events-none opacity-64" : undefined}
          />
        </PaginationItem>

        {pages.map((page, index) =>
          page === null ? (
            // The index is a legitimate key here: an ellipsis has no identity of
            // its own, and there are at most two, at fixed positions.
            <PaginationItem key={`gap-${index.toString()}`}>
              <PaginationEllipsis />
            </PaginationItem>
          ) : (
            <PaginationItem key={page}>
              <PageLink
                page={page}
                isActive={page === currentPage}
                onSelect={handlePageChange}
              />
            </PaginationItem>
          ),
        )}

        <PaginationItem>
          <PaginationNext
            onClick={handleNext}
            aria-disabled={atEnd}
            className={atEnd ? "pointer-events-none opacity-64" : undefined}
          />
        </PaginationItem>
      </PaginationContent>
    </PaginationNav>
  )
}

/**
 * One page number.
 *
 * `PaginationLink` derives `aria-current="page"` from `isActive`, which the
 * hand-rolled version never set — the current page was a filled Button and
 * announced identically to every other page.
 */
function PageLink({
  page,
  isActive,
  onSelect,
}: {
  page: number
  isActive: boolean
  onSelect: (page: number) => void
}) {
  const handleClick = useCallback(() => {
    onSelect(page)
  }, [onSelect, page])

  return (
    <PaginationLink
      isActive={isActive}
      onClick={handleClick}
      aria-label={`Go to page ${page.toString()}`}
      className='rounded-full'
    >
      {page}
    </PaginationLink>
  )
}
