import { AuthPortal } from "@/app/(auth)/auth/_components/auth-portal"
import { getUser } from "@lib/auth"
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
  searchParams: Promise<{ next?: string; error?: string; tab?: string }>
}) {
  const user = await getUser()
  if (user) {
    redirect("/account")
  }

  const { next, tab } = await searchParams
  const redirectTo = next ?? "/account"
  const initialTab = tab === "signup" ? "signup" : "signin"
  const nonce = (await headers()).get("x-nonce") ?? undefined

  return (
    <AuthPortal initialTab={initialTab} redirectTo={redirectTo} nonce={nonce} />
  )
}
