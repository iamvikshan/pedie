import { getNewsletterSubscribers } from "@data/admin"
import { NewsletterGridClient } from "./newsletter-grid-client"
import { AdminPageHeader } from "@/app/(admin)/admin/_components/admin-page-layout"

export default async function AdminNewsletterPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>
}) {
  const params = await searchParams
  const page = Math.max(1, Math.floor(Number(params.page) || 1))
  const limit = Math.max(
    1,
    Math.min(100, Math.floor(Number(params.limit) || 10)),
  )
  const search = typeof params.search === "string" ? params.search : undefined

  const result = await getNewsletterSubscribers({ page, limit, search })

  return (
    <div className='space-y-4'>
      <AdminPageHeader
        title='Newsletter Subscribers'
        breadcrumbs={[
          { label: "Admin", href: "/admin" },
          { label: "Newsletter" },
        ]}
      />
      <NewsletterGridClient
        data={result.data}
        currentPage={result.page}
        totalPages={result.totalPages}
        perPage={limit}
        searchValue={search ?? ""}
      />
    </div>
  )
}
