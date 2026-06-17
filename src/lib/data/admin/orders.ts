import { z } from 'zod'
import type { Database } from '@app-types/database'
import { createAdminClient } from '@lib/supabase/admin'
import type { OrderRow, AdminPaginatedResult } from '@app-types/ui/admin'
import {
  orderRowSchema,
  adminOrderRowSchema,
  orderItemRowSchema,
  jsonSchema,
} from '../../../../types/schemas'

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

  let validatedData: unknown[] = []
  try {
    validatedData = z.array(adminOrderRowSchema).parse(data)
  } catch (err) {
    console.error('Validation error in getAdminOrders:', err)
    throw err
  }

  return {
    data: validatedData as unknown as OrderRow[],
    total,
    page,
    perPage: limit,
    totalPages: Math.ceil(total / limit),
  }
}

type DBOrder = Database['public']['Tables']['orders']['Row']
type DBOrderItem = Database['public']['Tables']['order_items']['Row']
type DBProfile = Database['public']['Tables']['profiles']['Row']

const adminOrderUpdateResultSchema = orderRowSchema.extend({
  profile: z
    .object({
      first_name: z.string().nullable(),
      last_name: z.string().nullable(),
      phone: z.string().nullable(),
    })
    .nullable(),
})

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

  if (error) {
    throw new Error(`Failed to update order: ${error.message}`)
  }

  try {
    return adminOrderUpdateResultSchema.parse(order)
  } catch (err) {
    console.error('Validation error in updateOrder:', err)
    throw err
  }
}

const adminProfileSchema = z.object({
  address: jsonSchema.nullable(),
  avatar_url: z.string().nullable(),
  banner_url: z.string().nullable(),
  created_at: z.string().nullable(),
  email: z.string().nullable(),
  first_name: z.string().nullable(),
  id: z.string(),
  identicon_url: z.string().nullable(),
  is_active: z.boolean(),
  last_login_at: z.string().nullable(),
  last_name: z.string().nullable(),
  phone: z.string().nullable(),
  role: z.enum(['customer', 'admin', 'editor', 'support'] as const),
  updated_at: z.string().nullable(),
})

const adminOrderDetailItemSchema = orderItemRowSchema.extend({
  listing: z
    .object({
      sku: z.string(),
      product: z
        .object({
          name: z.string(),
          brand: z
            .object({
              name: z.string(),
            })
            .nullable(),
        })
        .nullable(),
    })
    .nullable(),
})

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

  // Inferred directly from schema to eliminate double maintenance redundancy
  type ExtractedOrderItem = z.infer<typeof adminOrderDetailItemSchema>

  let validatedOrder: DBOrder | null = null
  let validatedItems: ExtractedOrderItem[] = []
  let validatedCustomer: DBProfile | null = null

  try {
    validatedOrder = orderRowSchema.parse(order)
    validatedItems = z.array(adminOrderDetailItemSchema).parse(items ?? [])
    validatedCustomer = customer ? adminProfileSchema.parse(customer) : null
  } catch (err) {
    console.error('Validation error in getAdminOrderDetail:', err)
    throw err
  }

  return {
    order: validatedOrder,
    items: validatedItems,
    customer: validatedCustomer,
  }
}
