import { CDN_URL } from "@/config"

if (!CDN_URL.startsWith("http")) {
  throw new Error("Invalid CDN_URL configuration")
}

// Removed unused isExternalAssetUrl helper

export function getCdnUrl(path: string | null | undefined): string {
  if (!path) {
    return `${CDN_URL.replace(/\/$/, "")}/products/generic/default.webp`
  }

  // Prevent double-prefixing for any fully-qualified absolute URL
  if (
    path.startsWith("http://") ||
    path.startsWith("https://") ||
    path.startsWith("//")
  ) {
    return path
  }

  const base = CDN_URL
  const cleanBase = base.replace(/\/$/, "")
  const cleanPath = path.replace(/^\//, "")
  return `${cleanBase}/${cleanPath}`
}
