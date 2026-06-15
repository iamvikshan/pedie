import { createAdminClient } from '@lib/supabase/admin'
import type { Database, Json } from '@app-types/database'
import type { AdminPaginatedResult } from '@app-types/ui/admin'
import type { SubscriberRow } from '@app-types/ui/admin'

type AdminLog = Database['public']['Tables']['admin_log']['Row']

export async function getNewsletterSubscribers(
  filters: { page?: number; limit?: number; search?: string | undefined } = {}
): Promise<AdminPaginatedResult<SubscriberRow>> {
  const supabase = createAdminClient()
  const page = filters.page ?? 1
  const limit = filters.limit ?? 10
  const from = (page - 1) * limit
  const to = from + limit - 1

  let query = supabase
    .from('newsletter_subscribers')
    .select('*', { count: 'exact' })
    .order('created_at', { ascending: false })

  if (filters.search) {
    const sanitized = filters.search.replace(/[^a-zA-Z0-9\s@._-]/g, '')
    query = query.ilike('email', `%${sanitized}%`)
  }

  query = query.range(from, to)

  const { data, count, error } = await query

  if (error) {
    console.error('Error fetching newsletter subscribers:', error)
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

export async function exportNewsletterCSV(): Promise<string> {
  const supabase = createAdminClient()

  const { data, error } = await supabase
    .from('newsletter_subscribers')
    .select('email, created_at')
    .order('created_at', { ascending: false })

  if (error) {
    console.error('Error exporting newsletter:', error)
    return 'email,created_at'
  }

  const escapeCsvField = (val: unknown): string => {
    const str = String(val ?? '')
    if (/[,"\n\r]/.test(str)) {
      return `"${str.replace(/"/g, '""')}"`
    }
    return str
  }
  const rows = (data ?? []).map(
    (s: { email: string; created_at: string | null }) =>
      `${escapeCsvField(s.email)},${escapeCsvField(s.created_at)}`
  )
  return ['email,created_at', ...rows].join('\n')
}

export async function getSyncHistory(limit = 20): Promise<AdminLog[]> {
  const supabase = createAdminClient()

  const { data, error } = await supabase
    .from('admin_log')
    .select('*')
    .order('created_at', { ascending: false })
    .limit(limit)

  if (error) {
    console.error('Error fetching sync history:', error)
    return []
  }

  return data ?? []
}

export async function logSyncResult(input: {
  triggered_by: string
  status: string
  rows_synced: number
  errors?: Json
}): Promise<AdminLog> {
  const supabase = createAdminClient()

  const { data, error } = await supabase
    .from('admin_log')
    .insert({
      triggered_by: input.triggered_by,
      status: input.status,
      action: 'sync',
      entity_type: 'sheets',
      details: { rows_synced: input.rows_synced },
      errors: input.errors ?? [],
    })
    .select()
    .single()

  if (error || !data) {
    throw new Error(`Failed to log sync result: ${error?.message}`)
  }

  return data
}
