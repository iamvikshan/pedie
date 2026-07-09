import { CatalogGrid } from "@/app/(store)/_components/catalog-grid"
import { Pagination } from "@/app/(store)/_components/pagination"
import { getStorefrontOffers } from "@data/offers"
import type { Metadata } from "next"
import { redirect } from "next/navigation"

export const metadata: Metadata = {
  title: "Deals | Pedie",
  description: "Shop the best deals on refurbished electronics in Kenya.",
}

type DealsPageProps = {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>
}

export default async function DealsPage({ searchParams }: DealsPageProps) {
  const resolvedSearchParams = await searchParams
  const pageParam =
    typeof resolvedSearchParams.page === "string"
      ? parseInt(resolvedSearchParams.page, 10)
      : 1
  const page = isNaN(pageParam) || pageParam < 1 ? 1 : pageParam
  const limit = 24

  const { data: rows, count: totalCount } = await getStorefrontOffers({
    discount_pct_gt: 0,
    page,
    limit,
  })

  const totalPages = Math.ceil(totalCount / limit)

  if (page > totalPages && totalPages > 0) {
    redirect(`/deals?page=${totalPages}`)
  }

  return (
    <div className='w-full pedie-container py-8'>
      <div className='mb-8'>
        <h1 className='text-3xl md:text-4xl font-bold text-ink mb-2'>Deals</h1>
        <p className='text-ink-muted'>
          Sale items first, sorted by biggest savings.
        </p>
      </div>

      <CatalogGrid
        rows={rows}
        emptyTitle='No deals available right now'
        emptyDescription='Check back soon!'
      />

      <Pagination
        currentPage={page}
        totalPages={totalPages}
        category_slug={null}
      />
    </div>
  )
}
