import { getAdminCategories } from "@data/admin"
import { CategoriesClient } from "./client"
import { AdminPageHeader } from "@/app/(admin)/admin/_components/admin-page-layout"

export default async function AdminCategoriesPage() {
  const categories = await getAdminCategories()

  return (
    <div className='space-y-4'>
      <AdminPageHeader
        title='Categories'
        breadcrumbs={[
          { label: "Admin", href: "/admin" },
          { label: "Categories" },
        ]}
      />
      <CategoriesClient categories={categories} />
    </div>
  )
}
