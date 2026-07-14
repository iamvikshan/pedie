import { Breadcrumbs } from "@/app/(store)/_components/breadcrumbs"
import { CatalogGrid } from "@/app/(store)/_components/catalog-grid"
import { Pagination } from "@/app/(store)/_components/pagination"
import { getStorefrontProducts } from "@data/offers"
import type { Metadata } from "next"
import { redirect } from "next/navigation"

export const metadata: Metadata = {
  title: "Shop All Products | Pedie",
  description:
    "Browse all refurbished electronics at Pedie — phones, laptops, tablets and more with warranty.",
}

type ShopPageProps = {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>
}

const EMPTY_SEGMENTS: { name: string; href: string }[] = []

export default async function ShopPage({ searchParams }: ShopPageProps) {
  const resolvedSearchParams = await searchParams
  const pageParam =
    typeof resolvedSearchParams.page === "string"
      ? parseInt(resolvedSearchParams.page, 10)
      : 1
  const page = isNaN(pageParam) || pageParam < 1 ? 1 : pageParam
  const limit = 24
  const collectionSlug =
    typeof resolvedSearchParams.collection === "string"
      ? resolvedSearchParams.collection
      : undefined

  const { data: rows, count: totalCount } = await getStorefrontProducts(
    collectionSlug
      ? { page, limit, collection_slug: collectionSlug }
      : { page, limit },
  )

  const totalPages = Math.ceil(totalCount / limit)

  if (page > totalPages && totalPages > 0) {
    redirect(`/shop?page=${totalPages}`)
  }

  return (
    <div className='w-full pedie-container py-8'>
      <Breadcrumbs segments={EMPTY_SEGMENTS} />

      <div className='mb-8 mt-4'>
        <h1 className='text-3xl md:text-4xl font-bold text-ink mb-2'>
          Shop All
        </h1>
        <p className='text-ink-muted'>
          Browse our collection of pristine refurbished electronics.
        </p>
      </div>

      <CatalogGrid rows={rows} />

      <Pagination currentPage={page} totalPages={totalPages} />
    </div>
  )
}
