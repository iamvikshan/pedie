import { createClient } from '@lib/supabase/server'
import type { Brand } from '@app-types/product' // V2.1: Use the central type

export async function getBrands(): Promise<Brand[]> {
  const supabase = await createClient()
  const { data, error } = await supabase
    .from('brands')
    .select('*')
    .eq('is_active', true)
    .order('sort_order', { ascending: true })

  if (error) {
    console.error('Error fetching brands:', error)
    return []
  }

  return data ?? []
}

/**
 * Optimized fetch for the Mobile Drawer / Header.
 * Limits the payload to the top 6 brands to prevent massive JSON serialization.
 */
export async function getTopHeaderBrands(limit = 6): Promise<Brand[]> {
  const supabase = await createClient()
  const { data, error } = await supabase
    .from('brands')
    .select('*')
    .eq('is_active', true)
    .order('sort_order', { ascending: true })
    .limit(limit)

  if (error) {
    console.error('Error fetching top header brands:', error)
    return []
  }

  return data ?? []
}
