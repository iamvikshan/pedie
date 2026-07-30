"use client"

import { GoogleIcon } from "@/app/(auth)/auth/_components/google-icon"
import { Input } from "@/components/ui/input"
import { config, getSiteUrl } from "@/config"
import { Alert } from "@components/ui/alert"
import { Button } from "@/components/ui/button"
import { createClient } from "@lib/supabase/client"
import { Turnstile } from "@marsidev/react-turnstile"
import type { ChangeEventHandler } from "react"
import { useCallback, useState } from "react"

type SignUpFormProps = {
  redirectTo?: string | undefined
  defaultEmail?: string | undefined
  nonce?: string | undefined
}

export function SignUpForm({
  redirectTo,
  defaultEmail = "",
  nonce,
}: SignUpFormProps) {
  const [firstName, setFirstName] = useState("")
  const [lastName, setLastName] = useState("")
  const [email, setEmail] = useState(defaultEmail)
  const [password, setPassword] = useState("")
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)
  const [success, setSuccess] = useState(false)
  const [captchaToken, setCaptchaToken] = useState<string | null>(null)
  const turnstileSiteKey = config.turnstileSiteKey

  const handleSignUp = useCallback(
    (e: React.SyntheticEvent<HTMLFormElement>) => {
      e.preventDefault()
      setLoading(true)
      setError(null)

      void (async () => {
        const supabase = createClient()
        const { error } = await supabase.auth.signUp({
          email: email.trim(),
          password,
          options: {
            data: {
              first_name: firstName.trim(),
              last_name: lastName.trim(),
            },
            emailRedirectTo: `${getSiteUrl()}/auth/callback?next=${encodeURIComponent(redirectTo ?? "/")}`,
            ...(captchaToken ? { captchaToken } : {}),
          },
        })

        if (error) {
          if (error.message.includes("already registered")) {
            setError(
              "Use the Sign In tab if this email already has an account. Otherwise, try creating the account again.",
            )
          } else {
            setError(error.message)
          }
          setLoading(false)
          return
        }

        setSuccess(true)
        setLoading(false)
      })()
    },
    [email, password, firstName, lastName, captchaToken, redirectTo],
  )

  const handleGoogleSignIn = useCallback(() => {
    if (loading) return
    setLoading(true)
    const supabase = createClient()
    void (async () => {
      const { error } = await supabase.auth.signInWithOAuth({
        provider: "google",
        options: {
          redirectTo: `${getSiteUrl()}/auth/callback?next=${encodeURIComponent(redirectTo ?? "/")}`,
        },
      })
      if (error) {
        setError(error.message)
        setLoading(false)
      }
    })()
  }, [loading, redirectTo])

  if (success) {
    return (
      <Alert
        variant='success'
        className='border border-primary/30 p-6 text-center'
      >
        <h2 className='text-lg font-semibold text-foreground'>
          Continue with your email
        </h2>
        <p className='mt-2 text-sm text-muted-foreground'>
          If <strong className='text-foreground'>{email}</strong> is new, use
          the confirmation link we sent. If it already has an account, switch to
          Sign In. The order links only after authentication.
        </p>
      </Alert>
    )
  }

  return (
    <div className='flex flex-col gap-6'>
      {/* Google Sign Up */}
      <Button
        onClick={handleGoogleSignIn}
        disabled={loading}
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

      {/* Email Sign Up */}
      <form onSubmit={handleSignUp} className='flex flex-col gap-4'>
        <div className='grid grid-cols-2 gap-4'>
          <div>
            <label
              htmlFor='firstName'
              className='block text-sm font-medium text-foreground mb-1'
            >
              First Name
            </label>
            <Input
              id='firstName'
              type='text'
              value={firstName}
              onChange={useCallback<ChangeEventHandler<HTMLInputElement>>(e => {
                setFirstName(e.target.value)
              }, [])}
              required
              placeholder='John'
              size='lg'
            />
          </div>
          <div>
            <label
              htmlFor='lastName'
              className='block text-sm font-medium text-foreground mb-1'
            >
              Last Name
            </label>
            <Input
              id='lastName'
              type='text'
              value={lastName}
              onChange={useCallback<ChangeEventHandler<HTMLInputElement>>(e => {
                setLastName(e.target.value)
              }, [])}
              required
              placeholder='Doe'
              size='lg'
            />
          </div>
        </div>
        <div>
          <label
            htmlFor='email'
            className='block text-sm font-medium text-foreground mb-1'
          >
            Email
          </label>
          <Input
            id='email'
            type='email'
            value={email}
            onChange={useCallback<ChangeEventHandler<HTMLInputElement>>(e => {
              setEmail(e.target.value)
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
            placeholder='Min. 6 characters'
            size='lg'
          />
        </div>

        {/* Cloudflare Turnstile */}
        <div className='flex justify-center my-4 overflow-hidden rounded-2xl'>
          {turnstileSiteKey ? (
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
          ) : null}
        </div>

        {error && <Alert variant='error'>{error}</Alert>}

        <Button
          type='submit'
          variant='default'
          size='lg'
          loading={loading}
          disabled={loading || (!!turnstileSiteKey && !captchaToken)}
          className='mx-auto'
        >
          {loading ? "Creating account..." : "Create Account"}
        </Button>
      </form>
    </div>
  )
}
