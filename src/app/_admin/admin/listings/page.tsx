import { AdminPageHeader } from "@/app/_admin/admin/_components/admin-page-layout"
import { getAdminListings } from "@data/admin/inventory"
import { createAdminClient } from "@lib/supabase/admin"
import { ListingsGridClient } from "./listings-grid-client"

import type { ConditionGrade, ListingStatus } from "@app-types/banned/inventory"
import type { AdminListingFilters } from "@app-types/ui/admin"

export default async function AdminListingsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>
}) {
  const params = await searchParams
  const pageParam = Array.isArray(params.page) ? params.page[0] : params.page
  const page = Number(pageParam) || 1
  const limitParam = Array.isArray(params.limit)
    ? params.limit[0]
    : params.limit
  const limit = Number(limitParam) || 10
  const searchParam = Array.isArray(params.search)
    ? params.search[0]
    : params.search
  const search = typeof searchParam === "string" ? searchParam : ""
  const viewParam = Array.isArray(params.view) ? params.view[0] : params.view
  const view = typeof viewParam === "string" ? viewParam : "active"
  const conditionParam = Array.isArray(params.condition)
    ? params.condition[0]
    : params.condition
  const condition =
    typeof conditionParam === "string" ? conditionParam : undefined

  let status: string | undefined = undefined
  if (view === "triage") status = "draft"
  else if (view === "active") status = "active"
  else if (view === "archived") status = "archived"

  const filters: AdminListingFilters = {
    page,
    limit,
    ...(search ? { search } : {}),
    ...(status ? { status: status as ListingStatus } : {}),
    ...(condition
      ? {
          condition: condition as ConditionGrade,
        }
      : {}),
  }

  const supabase = createAdminClient()
  const [result, productsResult] = await Promise.all([
    getAdminListings(filters),
    supabase
      .from("products")
      .select("id, name, brand_id, slug, brand:brands(slug)")
      .order("name"),
  ])

  const products = (productsResult.data ?? []).map(p => {
    const brandData = p.brand
    const brandSlug =
      (Array.isArray(brandData) ? brandData[0]?.slug : brandData?.slug) ?? ""
    return {
      id: p.id,
      name: p.name,
      brand_id: p.brand_id,
      product_slug: p.slug,
      brand_slug: brandSlug,
    }
  })

  return (
    <div className='space-y-4'>
      <AdminPageHeader
        title='Listings'
        breadcrumbs={[
          { label: "Admin", href: "/admin" },
          { label: "Listings" },
        ]}
      />
      <ListingsGridClient
        data={result.data}
        currentPage={result.page}
        totalPages={result.totalPages}
        perPage={limit}
        searchValue={search}
        currentView={view}
        products={products}
      />
    </div>
  )
}
