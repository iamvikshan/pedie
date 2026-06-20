"use client"

import { Alert } from "@components/ui/alert"
import { Button } from "@components/ui/button"
import { GoogleIcon } from "@/app/(auth)/auth/_components/google-icon"
import { Input } from "@/components/ui/inputs/field"
import { createClient } from "@lib/supabase/client"
import { getSiteUrl } from "@/config"
import { useRouter } from "next/navigation"
import { useState } from "react"
import { Turnstile } from "@marsidev/react-turnstile"

type SignInFormProps = {
  redirectTo?: string | undefined
  nonce?: string | undefined
}

export function SignInForm({ redirectTo, nonce }: SignInFormProps) {
  const router = useRouter()
  const [identifier, setIdentifier] = useState("")
  const [password, setPassword] = useState("")
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)
  const [captchaToken, setCaptchaToken] = useState<string | null>(null)
  const turnstileSiteKey = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY

  const handleEmailSignIn = async (e: React.FormEvent) => {
    e.preventDefault()
    setLoading(true)
    setError(null)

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

      router.push(redirectTo || "/")
      router.refresh()
    } catch {
      setError("Invalid email or password")
      setLoading(false)
    }
  }

  const handleGoogleSignIn = async () => {
    const supabase = createClient()
    const { error } = await supabase.auth.signInWithOAuth({
      provider: "google",
      options: {
        redirectTo: `${getSiteUrl()}/auth/callback?next=${encodeURIComponent(redirectTo || "/")}`,
      },
    })

    if (error) {
      setError(error.message)
    }
  }

  return (
    <div className='space-y-6'>
      {/* Google Sign In */}
      <Button
        onClick={() => {
          void handleGoogleSignIn()
        }}
        variant='secondary'
        size='lg'
        className='w-full gap-3'
      >
        <GoogleIcon />
        Continue with Google
      </Button>

      <div className='flex items-center gap-4'>
        <div className='flex-1 border-t border-border' />
        <span className='text-xs text-ink-muted'>or</span>
        <div className='flex-1 border-t border-border' />
      </div>

      {/* Email Sign In */}
      <form
        onSubmit={e => {
          void handleEmailSignIn(e)
        }}
        className='space-y-4'
      >
        <div>
          <label
            htmlFor='identifier'
            className='block text-sm font-medium text-ink mb-1'
          >
            Email
          </label>
          <Input
            id='identifier'
            type='email'
            value={identifier}
            onChange={e => {
              setIdentifier(e.target.value)
            }}
            required
            placeholder='you@example.com'
            size='lg'
          />
        </div>
        <div>
          <label
            htmlFor='password'
            className='block text-sm font-medium text-ink mb-1'
          >
            Password
          </label>
          <Input
            id='password'
            type='password'
            value={password}
            onChange={e => {
              setPassword(e.target.value)
            }}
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
              onSuccess={token => {
                setCaptchaToken(token)
              }}
              onExpire={() => {
                setCaptchaToken(null)
              }}
              onError={() => {
                setCaptchaToken(null)
              }}
              {...(nonce ? { scriptOptions: { nonce } } : {})}
            />
          </div>
        )}

        {error && <Alert variant='error'>{error}</Alert>}

        <Button
          type='submit'
          variant='premium'
          className='w-full'
          disabled={loading || (!!turnstileSiteKey && !captchaToken)}
        >
          {loading ? "Signing in..." : "Sign In"}
        </Button>
      </form>
    </div>
  )
}
