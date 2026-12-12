import type { AuthUser } from "@lib/auth"
import { Effect, Exit, rpcEffect } from "@lib/effect"
import { sendWelcomeEmail } from "@lib/email/send"
import { claimGuestOrdersForUser } from "@server/services/orders"
import { clearSessionId, getSessionId } from "@lib/session"
import { createClient } from "@lib/supabase/server"
import { after, NextResponse } from "next/server"

type ServerClient = Awaited<ReturnType<typeof createClient>>

async function waitForProfileCreation(
  supabase: ServerClient,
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

async function sendNewUserWelcomeEmail(user: AuthUser): Promise<void> {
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

  // Durable dispatch (notification_log + retries) awaited inside after() so it
  // survives past the redirect instead of being killed on function teardown.
  await sendWelcomeEmail(user.email, userName)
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

        const sessionId = await getSessionId()
        const claimResult = await claimGuestOrdersForUser(
          supabase,
          user.id,
          sessionId,
        )
        if (claimResult.success && sessionId) {
          await clearSessionId()
        }
        after(() => sendNewUserWelcomeEmail(user))
      }

      // Staff land on their role's console (post_auth_landing → role_landing);
      // everyone else follows the validated `next`. Never silently home.
      const landingExit = await Effect.runPromiseExit(
        rpcEffect(async () => {
          const { data, error } = await supabase.rpc("post_auth_landing")
          if (error) throw error
          return data
        }, "post_auth_landing"),
      )
      const landing = Exit.isSuccess(landingExit) ? landingExit.value : null
      const dest = landing?.startsWith("/") ? landing : next

      const forwardedHost = request.headers.get("x-forwarded-host")
      const isLocalEnv = process.env.NODE_ENV === "development"
      const redirectUrl = getRedirectUrl(
        origin,
        dest,
        isLocalEnv,
        forwardedHost,
      )
      return NextResponse.redirect(redirectUrl)
    }
  }

  // Auth error — redirect to unified auth with error
  return NextResponse.redirect(`${origin}/auth?error=auth_callback_failed`)
}
