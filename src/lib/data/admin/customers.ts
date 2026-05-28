import type { Database } from '@app-types/database'
import { createAdminClient } from '@lib/supabase/admin'
import type { AdminPaginatedResult } from './orders'

type UserRole = Database['public']['Enums']['user_role']

export interface AdminCustomerFilters {
  search?: string
  role?: string
  page?: number
  limit?: number
}

export interface AdminReviewFilters {
  rating?: number
  page?: number
  limit?: number
  search?: string
}

export async function getAdminCustomers(
  filters: AdminCustomerFilters = {}
): Promise<AdminPaginatedResult<Record<string, unknown>>> {
  const supabase = createAdminClient()
  const page = filters.page ?? 1
  const limit = filters.limit ?? 10
  const from = (page - 1) * limit
  const to = from + limit - 1

  let query = supabase
    .from('profiles')
    .select('*', { count: 'exact' })
    .order('created_at', { ascending: false })

  if (filters.role) {
    query = query.eq('role', filters.role as UserRole)
  }
  if (filters.search) {
    const sanitized = filters.search.replace(/[^a-zA-Z0-9\s@._-]/g, '')
    query = query.or(
      `first_name.ilike.%${sanitized}%,last_name.ilike.%${sanitized}%,phone.ilike.%${sanitized}%`
    )
  }

  query = query.range(from, to)

  const { data, count, error } = await query

  if (error) {
    console.error('Error fetching admin customers:', error)
    return { data: [], total: 0, page, totalPages: 0 }
  }

  const total = count ?? 0
  return {
    data: (data as Record<string, unknown>[]) ?? [],
    total,
    page,
    totalPages: Math.ceil(total / limit),
  }
}

export async function getAdminCustomerDetail(id: string): Promise<{
  profile: Record<string, unknown> | null
  orders: Record<string, unknown>[]
  wishlist: Record<string, unknown>[]
}> {
  const supabase = createAdminClient()

  const { data: profile } = await supabase
    .from('profiles')
    .select('*')
    .eq('id', id)
    .single()

  const { data: orders } = await supabase
    .from('orders')
    .select('*')
    .eq('user_id', id)
    .order('created_at', { ascending: false })

  const { data: wishlist } = await supabase
    .from('wishlist')
    .select('*, product:products(name, brand:brands(name))')
    .eq('user_id', id)

  return {
    profile: (profile as Record<string, unknown>) ?? null,
    orders: (orders as Record<string, unknown>[]) ?? [],
    wishlist: (wishlist as Record<string, unknown>[]) ?? [],
  }
}

export async function updateUserRole(
  id: string,
  role: string
): Promise<Record<string, unknown>> {
  const supabase = createAdminClient()

  const { data: profile, error } = await supabase
    .from('profiles')
    .update({ role: role as UserRole })
    .eq('id', id)
    .select()
    .single()

  if (error || !profile) {
    throw new Error(`Failed to update user role: ${error?.message}`)
  }

  return profile as Record<string, unknown>
}

export async function getAdminReviews(
  filters: AdminReviewFilters = {}
): Promise<AdminPaginatedResult<Record<string, unknown>>> {
  const supabase = createAdminClient()
  const page = filters.page ?? 1
  const limit = filters.limit ?? 10
  const from = (page - 1) * limit
  const to = from + limit - 1

  let query = supabase
    .from('reviews')
    .select(
      '*, product:products(name, brand:brands(name)), profile:profiles(first_name, last_name)',
      { count: 'exact' }
    )
    .order('created_at', { ascending: false })

  if (filters.rating) {
    query = query.eq('rating', filters.rating)
  }

  if (filters.search) {
    const sanitized = filters.search.replace(/[^a-zA-Z0-9\s@._-]/g, '')
    query = query.or(`title.ilike.%${sanitized}%,body.ilike.%${sanitized}%`)
  }

  query = query.range(from, to)

  const { data, count, error } = await query

  if (error) {
    console.error('Error fetching admin reviews:', error)
    return { data: [], total: 0, page, totalPages: 0 }
  }

  const total = count ?? 0
  return {
    data: (data as Record<string, unknown>[]) ?? [],
    total,
    page,
    totalPages: Math.ceil(total / limit),
  }
}

export async function deleteReview(id: string): Promise<boolean> {
  const supabase = createAdminClient()

  const { error } = await supabase.from('reviews').delete().eq('id', id)

  if (error) {
    throw new Error(`Failed to delete review: ${error.message}`)
  }

  return true
}
