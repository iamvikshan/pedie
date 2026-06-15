import { requireAdmin } from '@lib/auth/adminGuard'
import { deleteProduct, updateProduct, productUpdateSchema } from '@data/admin'
import { createAdminClient } from '@lib/supabase/admin'
import { logAdminEvent } from '@lib/data/audit'
import { NextResponse } from 'next/server'

async function syncPrimaryCategory(
  productId: string,
  categoryId?: string | null
) {
  const supabase = createAdminClient()

  if (!categoryId) {
    return
  }

  const { error: clearPrimaryError } = await supabase
    .from('product_categories')
    .update({ is_primary: false })
    .eq('product_id', productId)
    .eq('is_primary', true)

  if (clearPrimaryError) {
    throw new Error(
      `Failed to clear primary product category: ${clearPrimaryError.message}`
    )
  }

  const { error: upsertError } = await supabase
    .from('product_categories')
    .upsert(
      {
        product_id: productId,
        category_id: categoryId,
        is_primary: true,
      },
      { onConflict: 'product_id,category_id' }
    )

  if (upsertError) {
    throw new Error(
      `Failed to link primary product category: ${upsertError.message}`
    )
  }
}

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const guard = await requireAdmin()
    if (guard instanceof NextResponse) return guard

    const { id } = await params

    const supabase = createAdminClient()
    const [{ data: product, error: productError }, { data: primaryCategory }] =
      await Promise.all([
        supabase.from('products').select('*').eq('id', id).single(),
        supabase
          .from('product_categories')
          .select('category_id')
          .eq('product_id', id)
          .eq('is_primary', true)
          .maybeSingle(),
      ])

    if (productError) {
      return NextResponse.json(
        { error: `Failed to load product: ${productError.message}` },
        { status: 500 }
      )
    }

    if (!product) {
      return NextResponse.json({ error: 'Product not found' }, { status: 404 })
    }

    return NextResponse.json({
      ...product,
      category_id: primaryCategory?.category_id ?? null,
    })
  } catch (error) {
    console.error('Failed to fetch product:', error)
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    )
  }
}

export async function PUT(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const guard = await requireAdmin()
    if (guard instanceof NextResponse) return guard
    const user = guard

    const { id } = await params
    const body = await request.json()
    const categoryId =
      typeof body.category_id === 'string' && body.category_id.trim()
        ? body.category_id
        : null

    // Allowlist body fields to prevent injection of unexpected properties
    const allowed = {
      brand_id: body.brand_id,
      name: body.name,
      slug: body.slug,
      description: body.description,
      image: body.image,
      specs: body.specs,
    }
    const filtered = Object.fromEntries(
      Object.entries(allowed).filter(([, v]) => v !== undefined)
    )

    if (Object.keys(filtered).length === 0) {
      return NextResponse.json(
        { error: 'No updatable fields provided' },
        { status: 400 }
      )
    }

    const parsed = productUpdateSchema.safeParse(filtered)
    if (!parsed.success) {
      return NextResponse.json(
        { error: 'Invalid product data' },
        { status: 400 }
      )
    }

    const product = await updateProduct(id, parsed.data)
    logAdminEvent(user.id, 'update', 'product', id)

    if (body.category_id !== undefined) {
      await syncPrimaryCategory(id, categoryId)
    }

    return NextResponse.json(product)
  } catch (error) {
    console.error('Failed to update product:', error)
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    )
  }
}

export async function DELETE(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const guard = await requireAdmin()
    if (guard instanceof NextResponse) return guard
    const user = guard

    const { id } = await params
    await deleteProduct(id)
    logAdminEvent(user.id, 'delete', 'product', id)
    return NextResponse.json({ success: true })
  } catch (error) {
    console.error('Failed to delete product:', error)
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    )
  }
}
