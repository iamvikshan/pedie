/**
 * BANNED STUB — DO NOT IMPORT, USE, OR EDIT.
 *
 * This file exists solely to document what the admin layer expects from a
 * module that was never built. It must never be imported anywhere in the
 * codebase. If you need these functions, the feature must be implemented first
 * (see roadmap Phase 8).
 *
 * Last reviewed: 2026-07-14
 */
type SyncReport = {
  synced: number
  errors: number
}

export function syncFromSheets(_source: string): SyncReport {
  // Stub: Google Sheets sync not yet implemented
  return { synced: 0, errors: 0 }
}

export function syncToSheets(_options: {
  mode: string
  source: string
}): SyncReport {
  // Stub: Google Sheets sync not yet implemented
  return { synced: 0, errors: 0 }
}
