import { requireAdmin } from '@lib/auth/adminGuard'
import { deleteListing, updateListing, listingUpdateSchema } from '@data/admin'
import { logAdminEvent } from '@lib/data/audit'
import { NextResponse } from 'next/server'
import { createAdminClient } from '@lib/supabase/admin'
import type { Database } from '@app-types/database'

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const guard = await requireAdmin()
    if (guard instanceof NextResponse) return guard

    const { id } = await params

    const supabase = createAdminClient()
    const { data: listing, error: listingError } = await supabase
      .from('listings')
      .select('*')
      .eq('id', id)
      .single()

    if (listingError) {
      return NextResponse.json(
        { error: `Failed to load listing: ${listingError.message}` },
        { status: 500 }
      )
    }

    return NextResponse.json(listing)
  } catch (error) {
    console.error('Failed to fetch listing:', error)
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    )
  }
}

type UpdateRequestBody = {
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
  notes?: string[] | null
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
    const body = (await request.json()) as UpdateRequestBody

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

    // Filter out undefined values so only explicitly provided fields are updated
    const filtered = Object.fromEntries(
      Object.entries(allowed).filter(([, v]) => v !== undefined)
    )

    if (Object.keys(filtered).length === 0) {
      return NextResponse.json(
        { error: 'No updatable fields provided' },
        { status: 400 }
      )
    }

    const parsed = listingUpdateSchema.safeParse(filtered)
    if (!parsed.success) {
      return NextResponse.json(
        { error: 'Invalid listing data' },
        { status: 400 }
      )
    }

    const listing = await updateListing(id, parsed.data)

    logAdminEvent(user.id, 'update', 'listing', id)

    // Fire-and-forget: sync to sheets
    import('@lib/sheets/sync')
      .then(({ syncToSheets }) =>
        syncToSheets({ mode: 'additive', source: 'admin' })
      )
      .catch((err: unknown) => {
        console.error('Post-mutation sheets sync failed:', err)
      })

    return NextResponse.json(listing)
  } catch (error) {
    console.error('Failed to update listing:', error)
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
    await deleteListing(id)
    logAdminEvent(user.id, 'delete', 'listing', id)
    return NextResponse.json({ success: true })
  } catch (error) {
    console.error('Failed to delete listing:', error)
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    )
  }
}
