import { AdminPageHeader } from "@/app/_admin/admin/_components/admin-page-layout"
import { getAdminOrders } from "@data/admin"
import { OrdersGridClient } from "./orders-grid-client"

import type { OrderStatus } from "@app-types/banned/crm"
import type { AdminOrderFilters } from "@app-types/ui/admin"

export default async function AdminOrdersPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>
}) {
  const params = await searchParams
  const pageParam = Array.isArray(params.page) ? params.page[0] : params.page
  const page = Math.max(1, Math.floor(Number(pageParam) || 1))
  const limitParam = Array.isArray(params.limit)
    ? params.limit[0]
    : params.limit
  const limit = Math.max(1, Math.min(100, Math.floor(Number(limitParam) || 10)))
  const statusParam = Array.isArray(params.status)
    ? params.status[0]
    : params.status
  const status = typeof statusParam === "string" ? statusParam : undefined
  const searchParam = Array.isArray(params.search)
    ? params.search[0]
    : params.search
  const search = typeof searchParam === "string" ? searchParam : undefined

  const filters: AdminOrderFilters = {
    page,
    limit,
    ...(search ? { search } : {}),
    ...(status ? { status: status as OrderStatus } : {}),
  }

  const result = await getAdminOrders(filters)

  return (
    <div className='space-y-4'>
      <AdminPageHeader
        title='Orders'
        breadcrumbs={[{ label: "Admin", href: "/admin" }, { label: "Orders" }]}
      />
      <OrdersGridClient
        data={result.data}
        currentPage={result.page}
        totalPages={result.totalPages}
        perPage={limit}
        searchValue={search ?? ""}
        statusValue={status ?? ""}
      />
    </div>
  )
}
