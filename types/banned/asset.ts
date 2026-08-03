// Reference-only stubs, never executed.
// Decision 51: CDN url resolution is DB-only (via the `asset_url` SQL function
// and storefront views/RPCs). The admin layer is being rewritten onto that;
// until it lands, these stubs keep its imports resolvable. Nothing here runs at
// runtime. Do not import from here outside the admin layer.
export function getCdnUrl(path?: string | null): string {
  return path ?? ""
}

export function deriveFamily(): string {
  return ""
}

export function isExternalAssetUrl(): boolean {
  return false
}
