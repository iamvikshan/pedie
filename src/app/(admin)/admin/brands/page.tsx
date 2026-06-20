import { getAdminBrands } from "@data/admin"
import { BrandsGridClient } from "./brands-grid-client"
import { AdminPageHeader } from "@/app/(admin)/admin/_components/admin-page-layout"

export const metadata = {
  title: "Brands | Admin",
  description: "Manage platform brand mappings.",
}

export default async function AdminBrandsPage() {
  const brands = await getAdminBrands()

  return (
    <div className='space-y-4'>
      <AdminPageHeader
        title='Brands'
        breadcrumbs={[{ label: "Admin", href: "/admin" }, { label: "Brands" }]}
      />
      <BrandsGridClient data={brands} />
    </div>
  )
}
