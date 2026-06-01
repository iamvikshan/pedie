'use server'

import { revalidatePath } from 'next/cache'
import { createClient } from '@/lib/supabase/server'
import { getFilteredListings } from '@/lib/data/listings'
import { CATALOG_PAGE_SIZE } from '@/lib/format/filters'
import { requireAdminAction } from '@/lib/auth/adminActionGuard'
import type {
  ListingFilters,
  PaginationParams,
  SortOption,
} from '@app-types/ui/filters'

/**
 * Server Action to fetch additional pages of listings for infinite scroll.
 */
export async function fetchMoreListingsAction(
  categorySlug: string | null,
  filters: ListingFilters,
  sort: SortOption,
  page: number
) {
  const pagination: PaginationParams = {
    page,
    perPage: CATALOG_PAGE_SIZE,
  }
  return getFilteredListings(categorySlug, filters, sort, pagination)
}

// ----------------------------------------------------------------------------
// STATE MUTATION ACTIONS
// ----------------------------------------------------------------------------

export async function approveDraftAction(id: string) {
  await requireAdminAction()
  const supabase = await createClient()

  const { error } = await supabase
    .from('listings')
    .update({ status: 'active' })
    .eq('id', id)

  if (error) {
    console.error('Approve Error:', error)
    throw new Error('Failed to approve draft listing.')
  }

  revalidatePath('/admin/listings')
  return { success: true }
}

export async function updateDraftColorAction(id: string, color: string) {
  await requireAdminAction()
  const supabase = await createClient()

  const { error } = await supabase
    .from('listings')
    // Cast as any allows the BEFORE UPDATE trigger to safely handle the hex calculation
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    .update({ color } as any)
    .eq('id', id)

  if (error) {
    console.error('Color Update Error:', error)
    throw new Error('Failed to update listing color.')
  }

  revalidatePath('/admin/listings')
  return { success: true }
}

export async function deleteListingAction(id: string) {
  await requireAdminAction()
  const supabase = await createClient()

  const { error } = await supabase.from('listings').delete().eq('id', id)

  if (error) {
    console.error('Delete Error:', error)
    throw new Error('Failed to delete listing.')
  }

  revalidatePath('/admin/listings')
  return { success: true }
}
