import { requireAdmin } from '@lib/auth/adminGuard'
import { getAdminOrders } from '@data/admin'
import { NextResponse } from 'next/server'

export async function GET(request: Request) {
  try {
    const guard = await requireAdmin()
    if (guard instanceof NextResponse) return guard

    const url = new URL(request.url)
    const status = url.searchParams.get('status') ?? undefined
    const search = url.searchParams.get('search') ?? undefined
    const page = Number(url.searchParams.get('page')) || 1
    const rawLimit = Number(url.searchParams.get('limit')) || 10
    const limit = Math.min(Math.max(rawLimit, 1), 100)

    const result = await getAdminOrders({ status, search, page, limit })
    return NextResponse.json(result)
  } catch {
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    )
  }
}
