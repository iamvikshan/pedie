/**
 * BANNED STUB — DO NOT IMPORT, USE, OR EDIT.
 *
 * This file exists solely to document what the legacy admin importer expects
 * from the removed PIM action module. It must never be used for storefront
 * code. If you need real PIM behavior, implement the feature first.
 *
 * Last reviewed: 2026-07-14
 */

export function executePimAction(_rawPayload: unknown): {
  success: false
  error: string
} {
  return {
    success: false,
    error: "Legacy PIM importer is not implemented.",
  }
}
