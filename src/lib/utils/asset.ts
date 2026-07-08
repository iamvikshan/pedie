import { CDN_URL } from "@/config"

if (!CDN_URL.startsWith("http")) {
  throw new Error("Invalid CDN_URL configuration")
}

const CDN_HOSTNAME = new URL(CDN_URL).hostname

function isExternalAssetUrl(path: string | null | undefined): boolean {
  if (!path) return false
  const isAbsolute = path.startsWith("http://") || path.startsWith("https://")
  if (!isAbsolute) return false

  return !path.includes(CDN_HOSTNAME) && !path.includes("localhost")
}

export function getCdnUrl(path: string | null | undefined): string {
  if (!path) {
    return `${CDN_URL.replace(/\/$/, "")}/products/generic/default.webp`
  }

  if (isExternalAssetUrl(path)) return path

  const base = CDN_URL
  const cleanBase = base.replace(/\/$/, "")
  const cleanPath = path.replace(/^\//, "")
  return `${cleanBase}/${cleanPath}`
}
