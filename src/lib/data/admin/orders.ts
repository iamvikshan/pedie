import type { Database } from '@app-types/database'
import { createAdminClient } from '@lib/supabase/admin'
import type { OrderRow } from '@app-types/ui/admin'

export interface AdminPaginatedResult<T> {
  data: T[]
  total: number
  page: number
  totalPages: number
}

type OrderStatus = Database['public']['Enums']['order_status']
type OrderUpdate = Database['public']['Tables']['orders']['Update']

export interface AdminOrderFilters {
  status?: string
  search?: string
  page?: number
  limit?: number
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
    return { data: [], total: 0, page, totalPages: 0 }
  }

  const total = count ?? 0
  return {
    data: (data as OrderRow[]) ?? [],
    total,
    page,
    totalPages: Math.ceil(total / limit),
  }
}

export async function updateOrder(
  id: string,
  data: Record<string, unknown>
): Promise<Record<string, unknown>> {
  const supabase = createAdminClient()

  const { data: order, error } = await supabase
    .from('orders')
    .update({ ...data, updated_at: new Date().toISOString() } as OrderUpdate)
    .eq('id', id)
    .select('*, profile:profiles(first_name, last_name, phone)')
    .single()

  if (error || !order) {
    throw new Error(`Failed to update order: ${error?.message}`)
  }

  return order as Record<string, unknown>
}

export async function getAdminOrderDetail(id: string): Promise<{
  order: Record<string, unknown> | null
  items: Record<string, unknown>[]
  customer: Record<string, unknown> | null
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

  return {
    order: order as Record<string, unknown>,
    items: (items as Record<string, unknown>[]) ?? [],
    customer: (customer as Record<string, unknown>) ?? null,
  }
}
