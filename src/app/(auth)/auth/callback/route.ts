import { sendWelcomeEmail } from '@lib/email/send'
import { createClient } from '@lib/supabase/server'
import { NextResponse } from 'next/server'

export async function GET(request: Request) {
  const { searchParams, origin } = new URL(request.url)
  const code = searchParams.get('code')
  const rawNext = searchParams.get('next') ?? '/account'
  // Validate redirect to prevent open-redirect attacks
  const next =
    rawNext && rawNext.startsWith('/') && !rawNext.startsWith('//')
      ? rawNext
      : '/account'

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
            .from('profiles')
            .select('id')
            .eq('id', user.id)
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
            `${origin}/auth?error=profile_creation_failed`
          )
        }

        // Fire-and-forget welcome email if user is new (registered in the last 10 seconds)
        const isNewUser =
          user.created_at &&
          Date.now() - new Date(user.created_at).getTime() < 10000
        if (isNewUser && user.email) {
          const userName =
            user.user_metadata?.first_name ||
            user.user_metadata?.given_name ||
            'there'
          sendWelcomeEmail(user.email, userName).catch(console.error)
        }
      }

      const forwardedHost = request.headers.get('x-forwarded-host')
      const isLocalEnv = process.env.NODE_ENV === 'development'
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
