import type { Database } from '@app-types/database'
import { createAdminClient } from '@lib/supabase/admin'
import type { OrderRow, AdminPaginatedResult } from '@app-types/ui/admin'

type OrderStatus = Database['public']['Enums']['order_status']

export type AdminOrderFilters = {
  status?: string | undefined
  search?: string | undefined
  page?: number | undefined
  limit?: number | undefined
}

export async function getAdminOrders(
  filters: AdminOrderFilters = {}
): Promise<AdminPaginatedResult<OrderRow>> {
  const supabase = createAdminClient()
  const page = filters.page ?? 1
  const limit = filters.limit ?? 10
  const from = (page - 1) * limit
  const to = from + limit - 1

  let query = supabase
    .from('orders')
    .select('*, profile:profiles(first_name, last_name)', { count: 'exact' })
    .order('created_at', { ascending: false })

  if (filters.status) {
    query = query.eq('status', filters.status as OrderStatus)
  }

  if (filters.search) {
    const sanitized = filters.search.replace(/[^a-zA-Z0-9\s@._-]/g, '')
    // V2.1 Fix: payment_ref moved to transactions table, so we just search by Order ID
    query = query.or(`id.ilike.%${sanitized}%`)
  }

  query = query.range(from, to)

  const { data, count, error } = await query

  if (error) {
    console.error('Error fetching admin orders:', error)
    return { data: [], total: 0, page, perPage: limit, totalPages: 0 }
  }

  const total = count ?? 0
  return {
    data: data ?? [],
    total,
    page,
    perPage: limit,
    totalPages: Math.ceil(total / limit),
  }
}

type DBOrder = Database['public']['Tables']['orders']['Row']
type DBOrderItem = Database['public']['Tables']['order_items']['Row']
type DBProfile = Database['public']['Tables']['profiles']['Row']

export async function updateOrder(
  id: string,
  data: Database['public']['Tables']['orders']['Update']
): Promise<
  DBOrder & {
    profile: Pick<DBProfile, 'first_name' | 'last_name' | 'phone'> | null
  }
> {
  const supabase = createAdminClient()

  const { data: order, error } = await supabase
    .from('orders')
    .update({ ...data, updated_at: new Date().toISOString() })
    .eq('id', id)
    .select('*, profile:profiles(first_name, last_name, phone)')
    .single()

  if (error || !order) {
    throw new Error(`Failed to update order: ${error?.message}`)
  }

  return order
}

export async function getAdminOrderDetail(id: string): Promise<{
  order: DBOrder | null
  items: (DBOrderItem & {
    listing: {
      sku: string
      product: {
        name: string
        brand: {
          name: string
        } | null
      } | null
    } | null
  })[]
  customer: DBProfile | null
}> {
  const supabase = createAdminClient()

  const { data: order } = await supabase
    .from('orders')
    .select('*')
    .eq('id', id)
    .single()

  if (!order) {
    return { order: null, items: [], customer: null }
  }

  const { data: items } = await supabase
    .from('order_items')
    .select(
      '*, listing:listings(sku, product:products(name, brand:brands(name)))'
    )
    .eq('order_id', id)

  const { data: customer } = await supabase
    .from('profiles')
    .select('*')
    .eq('id', order.user_id)
    .single()

  // Map relation structures explicitly to avoid cast errors
  type ExtractedOrderItem = DBOrderItem & {
    listing: {
      sku: string
      product: {
        name: string
        brand: {
          name: string
        } | null
      } | null
    } | null
  }

  return {
    order: order,
    items: (items as ExtractedOrderItem[]) ?? [],
    customer: customer ?? null,
  }
}
