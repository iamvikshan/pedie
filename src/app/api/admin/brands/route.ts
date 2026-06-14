import { requireAdmin } from '@lib/auth/adminGuard'
import { createBrand, getAdminBrands, brandCreateSchema } from '@data/admin'
import { logAdminEvent } from '@lib/data/audit'
import { slugify } from '@lib/slug'
import { NextResponse } from 'next/server'

export async function GET() {
  try {
    const guard = await requireAdmin()
    if (guard instanceof NextResponse) return guard

    const brands = await getAdminBrands()
    return NextResponse.json(brands)
  } catch (error) {
    console.error('Failed to fetch brands:', error)
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    )
  }
}

export async function POST(request: Request) {
  try {
    const guard = await requireAdmin()
    if (guard instanceof NextResponse) return guard
    const user = guard

    const body = await request.json()
    const { name } = body

    if (!name) {
      return NextResponse.json({ error: 'name is required' }, { status: 400 })
    }

    const slug = slugify(body.slug || name)
    if (!slug) {
      return NextResponse.json(
        { error: 'Could not generate a valid slug from the provided name' },
        { status: 400 }
      )
    }

    const allowed = {
      name: body.name,
      slug,
      logo: body.logo,
      website: body.website,
      sort_order: body.sort_order,
    }

    const parsed = brandCreateSchema.safeParse(allowed)
    if (!parsed.success) {
      return NextResponse.json({ error: 'Invalid brand data' }, { status: 400 })
    }

    const brand = await createBrand(parsed.data)
    logAdminEvent(user.id, 'create', 'brand', brand.id as string)
    return NextResponse.json(brand, { status: 201 })
  } catch (error) {
    console.error('Failed to create brand:', error)
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    )
  }
}
