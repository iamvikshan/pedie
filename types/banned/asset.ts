// Reference-only stubs for the retired `src/lib/utils/asset.ts`.
// Decision 51: CDN url resolution is DB-only (via the `asset_url` SQL function and
// storefront views/RPCs). The admin layer still references the old resolver and is
// being rewritten; these stubs keep its imports resolvable and are never used at
// runtime by the storefront. Do not import from here outside the admin layer.
export function getCdnUrl(path?: string | null): string {
  return path ?? ""
}

export function deriveFamily(): string {
  return ""
}

export function isExternalAssetUrl(): boolean {
  return false
}
