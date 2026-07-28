import { AuthPortal } from "@/app/(auth)/auth/_components/auth-portal"
import { getUser } from "@lib/auth"
import { claimGuestOrdersForUser } from "@/lib/helpers/orderClaim"
import { clearSessionId, getSessionId } from "@lib/session"
import { createClient } from "@lib/supabase/server"
import type { Metadata } from "next"
import { headers } from "next/headers"
import { redirect } from "next/navigation"

export const metadata: Metadata = {
  title: "Authenticate | Pedie Tech",
  description:
    "Sign in or create a new account to access premium refurbished electronics.",
}

export default async function AuthPage({
  searchParams,
}: {
  searchParams: Promise<{
    next?: string
    error?: string
    tab?: string
    email?: string
  }>
}) {
  const { next, tab, email } = await searchParams
  const redirectTo =
    next?.startsWith("/") && !next.startsWith("//") ? next : "/account"
  const user = await getUser()
  if (user) {
    const [supabase, sessionId] = await Promise.all([
      createClient(),
      getSessionId(),
    ])
    const claimResult = await claimGuestOrdersForUser(
      supabase,
      user.id,
      sessionId,
    )
    if (claimResult.success && sessionId) await clearSessionId()
    redirect(redirectTo)
  }

  const initialTab = tab === "signup" ? "signup" : "signin"
  const defaultEmail = email?.trim() ?? ""
  const nonce = (await headers()).get("x-nonce") ?? undefined

  return (
    <AuthPortal
      initialTab={initialTab}
      redirectTo={redirectTo}
      defaultEmail={defaultEmail}
      nonce={nonce}
    />
  )
}
