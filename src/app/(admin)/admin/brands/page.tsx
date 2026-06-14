import { getAdminBrands } from '@data/admin'
import { BrandsGridClient } from './brandsGridClient'
import { AdminPageHeader } from '@/components/admin/layout/adminPageLayout'

export const metadata = {
  title: 'Brands | Admin',
  description: 'Manage platform brand mappings.',
}

export default async function AdminBrandsPage() {
  const brands = await getAdminBrands()

  return (
    <div className='space-y-4'>
      <AdminPageHeader
        title='Brands'
        breadcrumbs={[{ label: 'Admin', href: '/admin' }, { label: 'Brands' }]}
      />
      <BrandsGridClient data={brands} />
    </div>
  )
}
