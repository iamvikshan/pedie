import { getAdminCategories } from '@data/admin'
import { CategoriesClient } from './client'
import { AdminPageHeader } from '@/components/admin/layout/adminPageLayout'

export default async function AdminCategoriesPage() {
  const categories = await getAdminCategories()

  return (
    <div className='space-y-4'>
      <AdminPageHeader
        title='Categories'
        breadcrumbs={[
          { label: 'Admin', href: '/admin' },
          { label: 'Categories' },
        ]}
      />
      <CategoriesClient categories={categories} />
    </div>
  )
}
