import { requireAdmin } from '@lib/auth/adminGuard'
import { createAdminClient } from '@lib/supabase/admin'
import { NextResponse } from 'next/server'

export async function POST(request: Request) {
  try {
    const guard = await requireAdmin()
    if (guard instanceof NextResponse) return guard

    const body = (await request.json()) as {
      retail_price?: unknown
      sale_price?: unknown
      landed_cost?: unknown
      msrp?: unknown
    }
    const { retail_price, sale_price, landed_cost, msrp } = body

    const rpcParams: {
      p_retail_price?: number
      p_sale_price?: number
      p_landed_cost?: number
      p_msrp?: number
    } = {}

    const isValidNumber = (val: unknown): boolean => {
      if (typeof val === 'number') return Number.isFinite(val) && val >= 0
      if (typeof val === 'string') {
        return /^\d+(\.\d+)?$/.test(val.trim())
      }
      return false
    }

    if (
      retail_price != null &&
      retail_price !== '' &&
      isValidNumber(retail_price)
    ) {
      rpcParams.p_retail_price = Number(retail_price)
    }
    if (sale_price != null && sale_price !== '' && isValidNumber(sale_price)) {
      rpcParams.p_sale_price = Number(sale_price)
    }
    if (
      landed_cost != null &&
      landed_cost !== '' &&
      isValidNumber(landed_cost)
    ) {
      rpcParams.p_landed_cost = Number(landed_cost)
    }
    if (msrp != null && msrp !== '' && isValidNumber(msrp)) {
      rpcParams.p_msrp = Number(msrp)
    }

    const supabase = createAdminClient()
    const { data, error } = await supabase.rpc(
      'preview_listing_pricing',
      rpcParams
    )

    if (error) {
      console.error('Failed to preview listing pricing:', error)
      return NextResponse.json({ error: error.message }, { status: 400 })
    }

    return NextResponse.json(data)
  } catch (error) {
    console.error('Internal server error in listings preview api:', error)
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    )
  }
}
