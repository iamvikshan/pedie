import { AdminPageHeader } from "@/app/_admin/admin/_components/admin-page-layout"
import type { UserRole } from "@app-types/banned/crm"
import type { AdminCustomerFilters } from "@app-types/ui/admin"
import { getAdminCustomers } from "@data/admin"
import { CustomersGridClient } from "./customers-grid-client"

export default async function AdminCustomersPage({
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
  const limit = Math.max(1, Math.min(100, Math.floor(Number(limitParam) || 20)))
  const searchParam = Array.isArray(params.search)
    ? params.search[0]
    : params.search
  const search = typeof searchParam === "string" ? searchParam : undefined
  const roleParam = Array.isArray(params.role) ? params.role[0] : params.role
  const role = typeof roleParam === "string" ? roleParam : undefined

  const filters: AdminCustomerFilters = {
    page,
    limit,
    ...(search ? { search } : {}),
    ...(role ? { role: role as UserRole } : {}),
  }

  const result = await getAdminCustomers(filters)

  return (
    <div className='space-y-4'>
      <AdminPageHeader
        title='Customers'
        breadcrumbs={[
          { label: "Admin", href: "/admin" },
          { label: "Customers" },
        ]}
      />
      <CustomersGridClient
        data={result.data}
        currentPage={result.page}
        totalPages={result.totalPages}
        perPage={limit}
        searchValue={search ?? ""}
      />
    </div>
  )
}
