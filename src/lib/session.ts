import { cookies } from "next/headers"

/**
 * Retrieves the current guest session ID from the `store_session` cookie.
 * Returns the UUID string, or null if the cookie is not present.
 */
export async function getSessionId(): Promise<string | null> {
  const cookieStore = await cookies()
  const sessionCookie = cookieStore.get("store_session")
  return sessionCookie?.value ?? null
}

/**
 * Retrieves the current session ID, or lazily generates and sets a new one
 * in the HTTP-only `store_session` cookie with a 30-day expiry.
 */
export async function getOrCreateSessionId(): Promise<string> {
  const existingId = await getSessionId()
  if (existingId) {
    return existingId
  }

  const newId = crypto.randomUUID()
  const cookieStore = await cookies()
  cookieStore.set("store_session", newId, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    maxAge: 60 * 60 * 24 * 30, // 30 days
    path: "/",
  })

  return newId
}

/**
 * Clears/deletes the guest `store_session` cookie.
 */
export async function clearSessionId(): Promise<void> {
  const cookieStore = await cookies()
  cookieStore.delete("store_session")
}
