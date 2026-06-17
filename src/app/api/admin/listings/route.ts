import { requireAdmin } from '@lib/auth/adminGuard'
import {
  createListing,
  getAdminListings,
  listingCreateSchema,
} from '@data/admin'
import { logAdminEvent } from '@lib/data/audit'
import { NextResponse } from 'next/server'

import type { AdminListingFilters } from '@app-types/ui/admin'
import type { Database } from '@app-types/database'

export async function GET(request: Request) {
  try {
    const guard = await requireAdmin()
    if (guard instanceof NextResponse) return guard

    const { searchParams } = new URL(request.url)
    const rawPage = searchParams.get('page')
      ? Number(searchParams.get('page'))
      : undefined

    const page =
      rawPage !== undefined && Number.isFinite(rawPage)
        ? Math.max(1, Math.floor(rawPage))
        : undefined
    const limit = searchParams.get('limit')
      ? Math.min(Number(searchParams.get('limit')) || 20, 100)
      : undefined
    const status = searchParams.get('status') ?? undefined
    const condition = searchParams.get('condition') ?? undefined
    const search = searchParams.get('search') ?? undefined
    const categoryId = searchParams.get('categoryId') ?? undefined

    const filters: AdminListingFilters = {
      ...(page !== undefined ? { page } : {}),
      ...(limit !== undefined ? { limit } : {}),
      ...(search ? { search } : {}),
      ...(categoryId ? { categoryId } : {}),
      ...(status
        ? { status: status as Database['public']['Enums']['listing_status'] }
        : {}),
      ...(condition
        ? {
            condition:
              condition as Database['public']['Enums']['condition_grade'],
          }
        : {}),
    }

    const result = await getAdminListings(filters)
    return NextResponse.json(result)
  } catch {
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    )
  }
}

type CreateRequestBody = {
  product_id?: string
  storage?: string | null
  color?: string | null
  condition?: Database['public']['Enums']['condition_grade']
  battery_health?: number | null
  retail_price?: number
  sale_price?: number | null
  landed_cost?: number | null
  msrp?: number | null
  images?: string[] | null
  featured_override?: boolean | null
  status?: Database['public']['Enums']['listing_status']
  listing_type?: Database['public']['Enums']['listing_type']
  source?: string | null
  source_url?: string | null
  includes?: string[] | null
  admin_notes?: string | null
  quantity?: number
  notes?: string[] | string | null
}

export async function POST(request: Request) {
  try {
    const guard = await requireAdmin()
    if (guard instanceof NextResponse) return guard
    const user = guard

    const body = (await request.json()) as CreateRequestBody

    const allowed = {
      product_id: body.product_id,
      storage: body.storage,
      color: body.color,
      condition: body.condition,
      battery_health: body.battery_health,
      retail_price: body.retail_price,
      sale_price: body.sale_price,
      landed_cost: body.landed_cost,
      msrp: body.msrp,
      images: body.images,
      featured_override: body.featured_override,
      status: body.status,
      listing_type: body.listing_type,
      source: body.source,
      source_url: body.source_url,
      includes: body.includes,
      admin_notes: body.admin_notes,
      quantity: body.quantity,
      notes: body.notes,
    }

    // Convert notes from scalar string to string[] for DB
    if (typeof allowed.notes === 'string' && allowed.notes.trim()) {
      allowed.notes = allowed.notes
        .split('\n')
        .map((n: string) => n.trim())
        .filter(Boolean)
    } else if (!Array.isArray(allowed.notes)) {
      allowed.notes = null
    }

    const parsed = listingCreateSchema.safeParse(allowed)
    if (!parsed.success) {
      return NextResponse.json(
        { error: 'Invalid listing data' },
        { status: 400 }
      )
    }

    const listing = await createListing(parsed.data)

    logAdminEvent(user.id, 'create', 'listing', listing.id as string)

    // Fire-and-forget: sync to sheets
    import('@lib/sheets/sync')
      .then(({ syncToSheets }) =>
        syncToSheets({ mode: 'additive', source: 'admin' })
      )
      .catch((err: unknown) => {
        console.error('Post-mutation sheets sync failed:', err)
      })

    return NextResponse.json(listing, { status: 201 })
  } catch (error) {
    console.error('Failed to create listing:', error)
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    )
  }
}
