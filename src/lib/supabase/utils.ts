/**
 * Safely decodes base64url strings across Node.js and Edge runtimes.
 * Translates URL-safe characters (- and _) back to standard base64 (+ and /)
 * and restores necessary padding before calling atob().
 */
function base64urlDecode(str: string): string {
  let base64 = str.replace(/-/g, '+').replace(/_/g, '/')
  while (base64.length % 4) {
    base64 += '='
  }
  return decodeURIComponent(
    atob(base64)
      .split('')
      .map(c => '%' + ('00' + c.charCodeAt(0).toString(16)).slice(-2))
      .join('')
  )
}

/**
 * Safely encodes strings to base64url across Node.js and Edge runtimes.
 * Strips padding (=) and replaces standard characters (+ and /) with URL-safe variants.
 */
function base64urlEncode(str: string): string {
  return btoa(
    encodeURIComponent(str).replace(/%([0-9A-F]{2})/g, (_, p1) =>
      String.fromCharCode(parseInt(p1, 16))
    )
  )
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '')
}

/**
 * Strips heavyweight fields from base64-encoded Supabase session cookies
 * to keep the value below the 3180-byte `MAX_CHUNK_SIZE`.
 */
export function sanitizeSessionCookie(value: string): string {
  try {
    const decodedValue = decodeURIComponent(value)
    if (!decodedValue || !decodedValue.startsWith('base64-')) return value

    const base64Part = decodedValue.replace('base64-', '')
    const decodedStr = base64urlDecode(base64Part)
    const session = JSON.parse(decodedStr)

    // Execute the surgical strip
    delete session.provider_token
    delete session.provider_refresh_token
    if (session.user) {
      delete session.user.user_metadata
      delete session.user.identities
    }

    const finalString = `base64-${base64urlEncode(JSON.stringify(session))}`
    return finalString
  } catch (error) {
    console.error('[Cookie Strip Error]: Failed to sanitize session', error)
    return value
  }
}

/**
 * Sanitizes input queries for safe use inside PostgREST filters.
 * Strips characters that have syntactic meaning in PostgREST and escapes standard SQL wildcards.
 */
export function sanitizeForPostgrest(query: string): string {
  const stripped = query.replace(/[(),.:]/g, '')
  const escapedBackslashes = stripped.replace(/\\/g, '\\\\')
  return escapedBackslashes.replace(/%/g, '\\%').replace(/_/g, '\\_')
}
