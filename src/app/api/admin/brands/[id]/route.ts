import { requireAdmin } from '@lib/auth/adminGuard'
import { deleteBrand, updateBrand, brandUpdateSchema } from '@data/admin'
import { logAdminEvent } from '@lib/data/audit'
import { NextResponse } from 'next/server'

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

    const allowed = {
      name: body.name,
      slug: body.slug,
      logo: body.logo,
      website: body.website,
      sort_order: body.sort_order,
    }

    const parsed = brandUpdateSchema.safeParse(allowed)
    if (!parsed.success) {
      return NextResponse.json({ error: 'Invalid brand data' }, { status: 400 })
    }

    const brand = await updateBrand(id, parsed.data)
    logAdminEvent(user.id, 'update', 'brand', id)
    return NextResponse.json(brand)
  } catch (error) {
    console.error('Failed to update brand:', error)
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
    await deleteBrand(id)
    logAdminEvent(user.id, 'delete', 'brand', id)
    return NextResponse.json({ success: true })
  } catch (error) {
    console.error('Failed to delete brand:', error)
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    )
  }
}
