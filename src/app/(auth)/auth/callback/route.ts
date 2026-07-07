import { sendWelcomeEmail } from "@lib/email/send"
import { createClient } from "@lib/supabase/server"
import { getSessionId, clearSessionId } from "@lib/session"
import { NextResponse } from "next/server"

export async function GET(request: Request) {
  const { searchParams, origin } = new URL(request.url)
  const code = searchParams.get("code")
  const rawNext = searchParams.get("next") ?? "/account"
  
  // Validate redirect to prevent open-redirect attacks
  const next =
    rawNext.startsWith("/") && !rawNext.startsWith("//")
      ? rawNext
      : "/account"

  if (code) {
    const supabase = await createClient()
    const { error } = await supabase.auth.exchangeCodeForSession(code)
    if (!error) {
      const {
        data: { user },
      } = await supabase.auth.getUser()

      if (user) {
        // Polling loop to wait for the profile to be created by the DB trigger
        let profile = null
        for (let i = 0; i < 5; i++) {
          const { data } = await supabase
            .from("profiles")
            .select("id")
            .eq("id", user.id)
            .maybeSingle()

          if (data) {
            profile = data
            break
          }

          // Wait 100ms before retrying
          await new Promise(resolve => setTimeout(resolve, 100))
        }

        if (!profile) {
          console.error(`Profile not created by trigger for user ${user.id}`)
          return NextResponse.redirect(
            `${origin}/auth?error=profile_creation_failed`,
          )
        }

        // Merge guest cart if a guest session exists
        const sessionId = await getSessionId()
        if (sessionId) {
          try {
            const { error: mergeError } = await supabase.rpc(
              "merge_guest_cart",
              {
                p_session_id: sessionId,
                p_user_id: user.id,
              }
            )
            if (mergeError) {
              console.error("Failed to merge guest cart:", mergeError)
            } else {
              await clearSessionId()
            }
          } catch (mergeErr) {
            console.error("Unexpected error merging guest cart:", mergeErr)
          }
        }

        // Fire-and-forget welcome email if user is new (registered in the last 10 seconds)
        const isNewUser =
          user.created_at &&
          Date.now() - new Date(user.created_at).getTime() < 10000
        if (isNewUser && user.email) {
          const metadata = user.user_metadata
          const firstName =
            typeof metadata.first_name === "string"
              ? metadata.first_name
              : null
          const givenName =
            typeof metadata.given_name === "string"
              ? metadata.given_name
              : null
          const userName = firstName ?? givenName ?? "there"

          sendWelcomeEmail(user.email, userName).catch(console.error)
        }
      }

      const forwardedHost = request.headers.get("x-forwarded-host")
      const isLocalEnv = process.env.NODE_ENV === "development"
      if (isLocalEnv) {
        return NextResponse.redirect(`${origin}${next}`)
      } else if (forwardedHost) {
        return NextResponse.redirect(`https://${forwardedHost}${next}`)
      } else {
        return NextResponse.redirect(`${origin}${next}`)
      }
    }
  }

  // Auth error — redirect to unified auth with error
  return NextResponse.redirect(`${origin}/auth?error=auth_callback_failed`)
}
