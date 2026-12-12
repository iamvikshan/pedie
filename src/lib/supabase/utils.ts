/**
 * Fully decodes potentially nested or double-encoded URI components.
 */
function fullyDecodeURI(str: string): string {
  let decoded = str
  let previous = ""
  while (decoded !== previous && decoded.includes("%")) {
    previous = decoded
    try {
      decoded = decodeURIComponent(decoded)
    } catch (error) {
      // INTENTIONAL: stop decoding on malformed URI component.
      console.warn("Stopped URI decoding on malformed sequence", { error })
      break
    }
  }
  return decoded
}

/**
 * Safely decodes base64url strings across Node.js and Edge runtimes.
 * Translates URL-safe characters (- and _) back to standard base64 (+ and /)
 * and restores necessary padding before calling atob().
 */
function base64urlDecode(str: string): string {
  const decoded = fullyDecodeURI(str)
  const normalized = decoded.replace(/ /g, "+")
  let base64 = normalized.replace(/-/g, "+").replace(/_/g, "/")
  base64 = base64.replace(/[^A-Za-z0-9+/]/g, "")
  while (base64.length % 4) {
    base64 += "="
  }
  const binary = atob(base64)
  const bytes = new Uint8Array(binary.length)
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i)
  }
  return new TextDecoder().decode(bytes)
}

/**
 * Safely encodes strings to base64url across Node.js and Edge runtimes.
 * Strips padding (=) and replaces standard characters (+ and /) with URL-safe variants.
 */
function base64urlEncode(str: string): string {
  const bytes = new TextEncoder().encode(str)
  let binary = ""
  for (let i = 0; i < bytes.byteLength; i++) {
    binary += String.fromCharCode(bytes[i] ?? 0)
  }
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "")
}

type SessionPayload = {
  provider_token?: string | undefined
  provider_refresh_token?: string | undefined
  user?:
    | {
        user_metadata?: Record<string, unknown> | undefined
        identities?: unknown[] | undefined
      }
    | undefined
}

/**
 * Strips heavyweight fields from base64-encoded Supabase session cookies
 * to keep the value below the 3180-byte `MAX_CHUNK_SIZE`.
 */
export function sanitizeSessionCookie(value: string): string {
  try {
    const decodedValue = fullyDecodeURI(value)
    if (!decodedValue.startsWith("base64-")) return value

    const base64Part = decodedValue.replace("base64-", "")
    const decodedStr = base64urlDecode(base64Part)
    const session = JSON.parse(decodedStr) as SessionPayload

    // Execute the surgical strip
    session.provider_token = undefined
    session.provider_refresh_token = undefined
    if (session.user) {
      session.user.user_metadata = undefined
      session.user.identities = undefined
    }

    const finalString = `base64-${base64urlEncode(JSON.stringify(session))}`
    return finalString
  } catch (error) {
    console.error("[Cookie Strip Error]: Failed to sanitize session", error)
    return value
  }
}

/**
 * Sanitizes input queries for safe use inside PostgREST filters.
 * Strips characters that have syntactic meaning in PostgREST and escapes standard SQL wildcards.
 */
export function sanitizeForPostgrest(query: string): string {
  const stripped = query.replace(/[(),.:]/g, "")
  const escapedBackslashes = stripped.replace(/\\/g, "\\\\")
  return escapedBackslashes.replace(/%/g, "\\%").replace(/_/g, "\\_")
}
