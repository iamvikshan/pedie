/**
 * Sanitizes a URL string to allow only safe protocols (http and https).
 * Returns an empty string if the URL is empty, invalid, or utilizes an unsafe scheme.
 */
export function sanitizeUrl(url: string | null | undefined): string {
  if (!url) return ''
  const trimmed = url.trim()
  if (/^https?:\/\//i.test(trimmed)) {
    return trimmed
  }
  return ''
}
