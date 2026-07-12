import { sendWelcomeEmail } from "@lib/email/send"
import { clearSessionId, getSessionId } from "@lib/session"
import { createClient } from "@lib/supabase/server"
import type { User } from "@supabase/auth-js"
import type { SupabaseClient } from "@supabase/supabase-js"
import { NextResponse } from "next/server"

async function waitForProfileCreation(
  supabase: SupabaseClient,
  userId: string,
): Promise<boolean> {
  // Polling loop to wait for the profile to be created by the DB trigger
  for (let i = 0; i < 5; i++) {
    const { data } = await supabase
      .from("profiles")
      .select("id")
      .eq("id", userId)
      .maybeSingle()

    if (data) {
      return true
    }

    // Wait 100ms before retrying
    await new Promise(resolve => setTimeout(resolve, 100))
  }

  return false
}

async function mergeGuestOrder(
  supabase: SupabaseClient,
  userId: string,
): Promise<boolean> {
  const sessionId = await getSessionId()
  if (!sessionId) {
    return true
  }

  try {
    const { error: orderError } = await supabase.rpc("merge_guest_order", {
      p_session_id: sessionId,
      p_user_id: userId,
    })

    if (orderError) {
      console.error("Failed to merge guest order:", orderError)
      return false
    }

    await clearSessionId()
    return true
  } catch (mergeErr) {
    console.error("Unexpected error merging guest order:", mergeErr)
    return false
  }
}

function sendNewUserWelcomeEmail(user: User): void {
  const isNewUser =
    user.created_at && Date.now() - new Date(user.created_at).getTime() < 10000
  if (!isNewUser || !user.email) {
    return
  }

  const metadata = user.user_metadata
  const firstName =
    typeof metadata.first_name === "string" ? metadata.first_name : null
  const givenName =
    typeof metadata.given_name === "string" ? metadata.given_name : null
  const userName = firstName ?? givenName ?? "there"

  sendWelcomeEmail(user.email, userName).catch(console.error)
}

function getRedirectUrl(
  origin: string,
  next: string,
  isLocalEnv: boolean,
  forwardedHost: string | null,
): string {
  if (isLocalEnv) {
    return `${origin}${next}`
  } else if (forwardedHost) {
    return `https://${forwardedHost}${next}`
  } else {
    return `${origin}${next}`
  }
}

export async function GET(request: Request) {
  const { searchParams, origin } = new URL(request.url)
  const code = searchParams.get("code")
  const rawNext = searchParams.get("next") ?? "/account"

  // Validate redirect to prevent open-redirect attacks
  const next =
    rawNext.startsWith("/") && !rawNext.startsWith("//") ? rawNext : "/account"

  if (code) {
    const supabase = await createClient()
    const { error } = await supabase.auth.exchangeCodeForSession(code)
    if (!error) {
      const {
        data: { user },
      } = await supabase.auth.getUser()

      if (user) {
        const profileCreated = await waitForProfileCreation(supabase, user.id)
        if (!profileCreated) {
          console.error(`Profile not created by trigger for user ${user.id}`)
          return NextResponse.redirect(
            `${origin}/auth?error=profile_creation_failed`,
          )
        }

        await mergeGuestOrder(supabase, user.id)
        sendNewUserWelcomeEmail(user)
      }

      const forwardedHost = request.headers.get("x-forwarded-host")
      const isLocalEnv = process.env.NODE_ENV === "development"
      const redirectUrl = getRedirectUrl(
        origin,
        next,
        isLocalEnv,
        forwardedHost,
      )
      return NextResponse.redirect(redirectUrl)
    }
  }

  // Auth error — redirect to unified auth with error
  return NextResponse.redirect(`${origin}/auth?error=auth_callback_failed`)
}
