import type { SupabaseClient } from '@supabase/supabase-js'
import type { Database } from '@app-types/database'

function toSlug(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '')
}

export async function findOrCreateProduct(
  supabase: SupabaseClient<Database>,
  brandName: string,
  model: string,
  categorySlug: string
): Promise<string> {
  const brandSlug = toSlug(brandName)
  const { data: existingBrand } = await supabase
    .from('brands')
    .select('id')
    .eq('slug', brandSlug)
    .limit(1)
    .maybeSingle()

  let brandId: string
  if (existingBrand) {
    brandId = existingBrand.id
  } else {
    const { data: newBrand, error: brandError } = await supabase
      .from('brands')
      .insert({ name: brandName, slug: brandSlug })
      .select('id')
      .single()

    if (brandError || !newBrand)
      throw new Error(`Failed to create brand: ${brandError?.message}`)
    brandId = newBrand.id
  }

  const { data: existing } = await supabase
    .from('products')
    .select('id')
    .eq('brand_id', brandId)
    .eq('name', model)
    .limit(1)
    .maybeSingle()

  if (existing) {
    const { data: catData } = await supabase
      .from('categories')
      .select('id')
      .eq('slug', categorySlug)
      .limit(1)
      .maybeSingle()

    if (catData) {
      const { data: existingPrimary } = await supabase
        .from('product_categories')
        .select('category_id')
        .eq('product_id', existing.id)
        .eq('is_primary', true)
        .limit(1)
        .maybeSingle()

      const shouldBePrimary =
        !existingPrimary || existingPrimary.category_id === catData.id

      await supabase.from('product_categories').upsert(
        {
          product_id: existing.id,
          category_id: catData.id,
          is_primary: shouldBePrimary,
        },
        { onConflict: 'product_id,category_id' }
      )
    }
    return existing.id
  }

  const { data: category } = await supabase
    .from('categories')
    .select('id')
    .eq('slug', categorySlug)
    .limit(1)
    .maybeSingle()

  let categoryId: string
  if (category) {
    categoryId = category.id
  } else {
    const { data: electronicsRoot } = await supabase
      .from('categories')
      .select('id')
      .eq('slug', 'electronics')
      .limit(1)
      .maybeSingle()

    if (!electronicsRoot?.id) {
      throw new Error(
        `Cannot create category "${categorySlug}": Electronics root category not found.`
      )
    }

    const categoryName = categorySlug
      .replace(/-/g, ' ')
      .replace(/\b\w/g, c => c.toUpperCase())
    const { data: newCategory, error: catError } = await supabase
      .from('categories')
      .insert({
        name: categoryName,
        slug: categorySlug,
        parent_id: electronicsRoot.id,
      })
      .select('id')
      .single()

    if (catError || !newCategory)
      throw new Error(`Failed to find or create category: ${catError?.message}`)
    categoryId = newCategory.id
  }

  const slug = toSlug(`${brandName}-${model}`)
  const { data: newProduct, error: prodError } = await supabase
    .from('products')
    .upsert(
      { brand_id: brandId, name: model, slug },
      { onConflict: 'brand_id,name' }
    )
    .select('id')
    .single()

  if (prodError || !newProduct)
    throw new Error(`Failed to create product: ${prodError?.message}`)

  await supabase
    .from('product_categories')
    .upsert(
      { product_id: newProduct.id, category_id: categoryId, is_primary: true },
      { onConflict: 'product_id,category_id' }
    )

  return newProduct.id
}
