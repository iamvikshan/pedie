import { CatalogGrid } from "@/app/(store)/_components/catalog-grid"
import { Pagination } from "@/app/(store)/_components/pagination"
import { getStorefrontOffers, getStorefrontOffersCount } from "@data/offers"
import type { Metadata } from "next"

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

  const [rows, totalCount] = await Promise.all([
    getStorefrontOffers({ discount_pct_gt: 0, page, limit }),
    getStorefrontOffersCount({ discount_pct_gt: 0 }),
  ])

  const totalPages = Math.ceil(totalCount / limit)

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
