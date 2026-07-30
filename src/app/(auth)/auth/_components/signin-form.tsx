"use client"

import { GoogleIcon } from "@/app/(auth)/auth/_components/google-icon"
import { Input } from "@/components/ui/input"
import { config, getSiteUrl } from "@/config"
import { claimGuestOrders } from "@lib/actions/order-claim"
import { Alert } from "@components/ui/alert"
import { Button } from "@/components/ui/button"
import { createClient } from "@lib/supabase/client"
import { Turnstile } from "@marsidev/react-turnstile"
import { useRouter } from "next/navigation"
import type { ChangeEventHandler } from "react"
import { useCallback, useState } from "react"

type SignInFormProps = {
  redirectTo?: string | undefined
  defaultEmail?: string | undefined
  nonce?: string | undefined
}

export function SignInForm({
  redirectTo,
  defaultEmail = "",
  nonce,
}: SignInFormProps) {
  const router = useRouter()
  const [identifier, setIdentifier] = useState(defaultEmail)
  const [password, setPassword] = useState("")
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)
  const [captchaToken, setCaptchaToken] = useState<string | null>(null)
  const turnstileSiteKey = config.turnstileSiteKey

  const handleEmailSignIn = useCallback(
    (e: React.SyntheticEvent<HTMLFormElement>) => {
      e.preventDefault()
      setLoading(true)
      setError(null)

      void (async () => {
        try {
          const supabase = createClient()
          const { error } = await supabase.auth.signInWithPassword({
            email: identifier.trim(),
            password,
            options: captchaToken ? { captchaToken } : {},
          })

          if (error) {
            setError(error.message)
            setLoading(false)
            return
          }

          const claimResult = await claimGuestOrders()
          if (!claimResult.success) {
            console.warn("Guest order claim failed post-signin", {
              error: claimResult.error,
              context: { function: "SignInForm.handleEmailSignIn" },
            })
          }

          router.push(redirectTo ?? "/")
          router.refresh()
        } catch (err) {
          console.error({
            error: err,
            context: { function: "SignInForm.handleEmailSignIn" },
          })
          setError("Invalid email or password")
          setLoading(false)
        }
      })()
    },
    [identifier, password, captchaToken, redirectTo, router],
  )

  const handleGoogleSignIn = useCallback(() => {
    const supabase = createClient()
    void (async () => {
      const { error } = await supabase.auth.signInWithOAuth({
        provider: "google",
        options: {
          redirectTo: `${getSiteUrl()}/auth/callback?next=${encodeURIComponent(redirectTo ?? "/")}`,
        },
      })
      if (error) setError(error.message)
    })()
  }, [redirectTo])

  return (
    <div className='flex flex-col gap-6'>
      {/* Google Sign In */}
      <Button
        onClick={handleGoogleSignIn}
        variant='secondary'
        size='lg'
        className='mx-auto gap-3'
      >
        <GoogleIcon />
        Continue with Google
      </Button>

      <div className='flex items-center gap-4'>
        <div className='flex-1 border-t border-border' />
        <span className='text-xs text-muted-foreground'>or</span>
        <div className='flex-1 border-t border-border' />
      </div>

      {/* Email Sign In */}
      <form onSubmit={handleEmailSignIn} className='flex flex-col gap-4'>
        <div>
          <label
            htmlFor='identifier'
            className='block text-sm font-medium text-foreground mb-1'
          >
            Email
          </label>
          <Input
            id='identifier'
            type='email'
            value={identifier}
            onChange={useCallback<ChangeEventHandler<HTMLInputElement>>(e => {
              setIdentifier(e.target.value)
            }, [])}
            required
            placeholder='you@example.com'
            size='lg'
          />
        </div>
        <div>
          <label
            htmlFor='password'
            className='block text-sm font-medium text-foreground mb-1'
          >
            Password
          </label>
          <Input
            id='password'
            type='password'
            value={password}
            onChange={useCallback<ChangeEventHandler<HTMLInputElement>>(e => {
              setPassword(e.target.value)
            }, [])}
            required
            minLength={6}
            placeholder='••••••••'
            size='lg'
          />
        </div>

        {/* Cloudflare Turnstile */}
        {turnstileSiteKey && (
          <div className='flex justify-center my-4 overflow-hidden rounded-2xl'>
            <Turnstile
              siteKey={turnstileSiteKey}
              onSuccess={useCallback((token: string) => {
                setCaptchaToken(token)
              }, [])}
              onExpire={useCallback(() => {
                setCaptchaToken(null)
              }, [])}
              onError={useCallback(() => {
                setCaptchaToken(null)
              }, [])}
              {...(nonce ? { scriptOptions: { nonce } } : {})}
            />
          </div>
        )}

        {error && <Alert variant='error'>{error}</Alert>}

        <Button
          type='submit'
          variant='default'
          size='lg'
          loading={loading}
          disabled={loading || (!!turnstileSiteKey && !captchaToken)}
          className='mx-auto'
        >
          {loading ? "Signing in..." : "Sign In"}
        </Button>
      </form>
    </div>
  )
}
