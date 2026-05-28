/**
 * Safely decodes base64 strings across Node.js and Edge runtimes.
 */
function base64Decode(str: string): string {
  return decodeURIComponent(
    atob(str)
      .split('')
      .map(c => '%' + ('00' + c.charCodeAt(0).toString(16)).slice(-2))
      .join('')
  )
}

/**
 * Safely encodes strings to base64 across Node.js and Edge runtimes.
 */
function base64Encode(str: string): string {
  return btoa(
    encodeURIComponent(str).replace(/%([0-9A-F]{2})/g, (_, p1) =>
      String.fromCharCode(parseInt(p1, 16))
    )
  )
}

/**
 * Sanitizes base64-encoded Supabase session cookies to prevent 400 Bad Request
 * errors caused by HTTP header / cookie size limits (chunking bloat).
 */
export function sanitizeSessionCookie(value: string): string {
  if (!value || !value.startsWith('base64-')) return value

  try {
    const base64Part = value.replace('base64-', '')
    const decodedStr = base64Decode(base64Part)
    const sessionObj = JSON.parse(decodedStr)

    // Remove heavy provider tokens from the session cookie
    if (sessionObj.provider_token) delete sessionObj.provider_token
    if (sessionObj.provider_refresh_token)
      delete sessionObj.provider_refresh_token

    const slimmedBase64 = base64Encode(JSON.stringify(sessionObj))
    return `base64-${slimmedBase64}`
  } catch {
    return value
  }
}
