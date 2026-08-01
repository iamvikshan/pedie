"use client"

import { Input } from "@/components/ui/input"
import { config } from "@/config"
import { claimGuestOrders } from "@lib/actions/order-claim"
import { Alert } from "@components/ui/alert"
import { Button } from "@/components/ui/button"
import { createClient } from "@lib/supabase/client"
import { Turnstile } from "@marsidev/react-turnstile"
import { useRouter } from "next/navigation"
import { useCallback, useState } from "react"

type InlineSignInProps = {
  onDismiss?: () => void
}

export function InlineSignIn({ onDismiss }: InlineSignInProps) {
  const router = useRouter()
  const [email, setEmail] = useState("")
  const [password, setPassword] = useState("")
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)
  const [captchaToken, setCaptchaToken] = useState<string | null>(null)
  const turnstileSiteKey = config.turnstileSiteKey

  const handleEmailChange = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      setEmail(e.target.value)
    },
    [],
  )

  const handlePasswordChange = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      setPassword(e.target.value)
    },
    [],
  )

  const handleTurnstileSuccess = useCallback((token: string) => {
    setCaptchaToken(token)
  }, [])

  const handleTurnstileExpire = useCallback(() => {
    setCaptchaToken(null)
  }, [])

  const handleTurnstileError = useCallback(() => {
    setCaptchaToken(null)
  }, [])

  const handleDismiss = useCallback(() => {
    onDismiss?.()
  }, [onDismiss])

  const handleSubmit = useCallback(
    async (e: React.ChangeEvent<HTMLFormElement>) => {
      e.preventDefault()
      setLoading(true)
      setError(null)

      try {
        const supabase = createClient()
        const { error: signInError } = await supabase.auth.signInWithPassword({
          email: email.trim(),
          password,
          options: captchaToken ? { captchaToken } : {},
        })

        if (signInError) {
          setError("Invalid email or password")
          setLoading(false)
          return
        }

        const claimResult = await claimGuestOrders()
        if (!claimResult.success) {
          console.warn("Guest order claim failed post-signin", {
            error: claimResult.error,
            context: { function: "InlineSignIn.handleSubmit" },
          })
        }

        router.refresh()
        onDismiss?.()
      } catch (error) {
        console.error({
          error,
          context: {
            function: "InlineSignIn.handleSubmit",
            condition: "auth failure",
          },
        })
        setError("Invalid email or password")
      } finally {
        setLoading(false)
      }
    },
    [captchaToken, email, onDismiss, password, router],
  )

  const handleFormSubmit = useCallback(
    (e: React.ChangeEvent<HTMLFormElement>) => {
      void handleSubmit(e)
    },
    [handleSubmit],
  )

  return (
    <form
      onSubmit={handleFormSubmit}
      className='flex flex-col gap-4 rounded-2xl border border-border bg-card p-4 shadow-xs'
    >
      <div>
        <label
          htmlFor='inline-signin-email'
          className='mb-1 block text-sm font-medium text-foreground'
        >
          Email
        </label>
        <Input
          id='inline-signin-email'
          type='email'
          value={email}
          onChange={handleEmailChange}
          required
          placeholder='you@example.com'
          size='lg'
        />
      </div>

      <div>
        <label
          htmlFor='inline-signin-password'
          className='mb-1 block text-sm font-medium text-foreground'
        >
          Password
        </label>
        <Input
          id='inline-signin-password'
          type='password'
          value={password}
          onChange={handlePasswordChange}
          required
          minLength={6}
          placeholder='••••••••'
          size='lg'
        />
      </div>

      {turnstileSiteKey && (
        <div className='my-2 flex justify-center overflow-hidden rounded-2xl'>
          <Turnstile
            siteKey={turnstileSiteKey}
            onSuccess={handleTurnstileSuccess}
            onExpire={handleTurnstileExpire}
            onError={handleTurnstileError}
          />
        </div>
      )}

      {error && <Alert variant='error'>{error}</Alert>}

      <div className='flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between'>
        <Button
          variant='link'
          className='h-auto p-0 text-sm font-medium'
          onClick={handleDismiss}
        >
          Continue as guest
        </Button>
        <Button
          type='submit'
          variant='default'
          loading={loading}
          disabled={loading || (!!turnstileSiteKey && !captchaToken)}
        >
          {loading ? "Signing in..." : "Sign In"}
        </Button>
      </div>
    </form>
  )
}
