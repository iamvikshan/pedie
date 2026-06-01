import { getAdminCategories } from '@data/admin'
import { getBrands } from '@lib/data/brands'
import { createAdminClient } from '@lib/supabase/admin'
import { notFound } from 'next/navigation'
import { EditProductClient } from './client'

export default async function EditProductPage({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  const { id } = await params

  const supabase = createAdminClient()
  const [
    { data: product, error: productError },
    { data: primaryCategory, error: categoryError },
  ] = await Promise.all([
    supabase.from('products').select('*').eq('id', id).single(),
    supabase
      .from('product_categories')
      .select('category_id')
      .eq('product_id', id)
      .eq('is_primary', true)
      .maybeSingle(),
  ])

  if (productError) {
    throw new Error(`Failed to load product: ${productError.message}`)
  }

  if (categoryError) {
    throw new Error(
      `Failed to load primary product category: ${categoryError.message}`
    )
  }

  if (!product) {
    notFound()
  }

  const [brands, categoriesRaw] = await Promise.all([
    getBrands(),
    getAdminCategories(),
  ])
  const categories = categoriesRaw.map(c => ({
    id: c.id as string,
    name: c.name as string,
    slug: c.slug as string,
  }))

  return (
    <div className='space-y-4'>
      <h2 className='text-xl font-semibold text-ink'>Edit Product</h2>
      <div className='max-w-2xl glass rounded-3xl p-6'>
        <EditProductClient
          product={{
            ...product,
            category_id: primaryCategory?.category_id ?? null,
          }}
          brands={brands}
          categories={categories}
        />
      </div>
    </div>
  )
}
