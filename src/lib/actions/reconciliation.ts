'use server'

import { createClient } from '@/lib/supabase/server'
import { requireAdminAction } from '@/lib/auth/adminActionGuard'
import {
  listAssets,
  deleteAsset,
  type R2AssetMetadata,
} from '@/lib/utils/r2-edge'

/**
 * Executes a two-pass audit comparing physical R2 inventory to database image references.
 * Returns only the R2 objects that have no catalog associations.
 */
export async function runMediaAuditAction(): Promise<R2AssetMetadata[]> {
  // 1. Authenticate action
  await requireAdminAction()

  // 2. Pass 1: Fetch active database media references
  const supabase = await createClient()
  const { data: dbPaths, error } = await supabase.rpc('get_active_media_paths')

  if (error) {
    throw new Error(
      `Database error fetching active media paths: ${error.message}`
    )
  }

  const dbSet = new Set<string>()
  if (dbPaths) {
    dbPaths.forEach((row: { image_path: string }) => {
      if (row.image_path) {
        dbSet.add(row.image_path)
      }
    })
  }

  // 3. Pass 2: Call listAssets to fetch actual R2 inventory
  const r2Inventory = await listAssets()

  // 4. Diffing: Filter out active images to identify orphans
  const orphans = r2Inventory.filter(item => !dbSet.has(item.key))

  return orphans
}

/**
 * Deletes a batch of orphaned assets from Cloudflare R2.
 */
export async function deleteOrphansAction(
  keys: string[]
): Promise<{ success: boolean }> {
  // 1. Authenticate action
  await requireAdminAction()

  if (!keys || keys.length === 0) {
    return { success: true }
  }

  // 2. Perform parallel deletions in storage
  await Promise.all(keys.map(key => deleteAsset(key)))

  return { success: true }
}
