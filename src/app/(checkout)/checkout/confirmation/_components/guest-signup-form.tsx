"use client"

import { useState, useCallback } from "react"
import { useRouter } from "next/navigation"
import { TbLock, TbLoader, TbCheck, TbAlertCircle } from "react-icons/tb"
import { Button } from "@components/ui/button"
import { registerGuestAndLinkOrder } from "@lib/actions/orders"

type GuestSignUpFormProps = {
  orderId: string
  email: string
}

export function GuestSignUpForm({ orderId, email }: GuestSignUpFormProps) {
  const router = useRouter()
  const [password, setPassword] = useState("")
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [success, setSuccess] = useState(false)

  const handleSubmit = useCallback(
    async (e: React.SyntheticEvent<HTMLFormElement>) => {
      e.preventDefault()
      if (!password || password.length < 6) {
        setError("Password must be at least 6 characters long.")
        return
      }

      setIsSubmitting(true)
      setError(null)

      try {
        const res = await registerGuestAndLinkOrder(orderId, password)
        if (res.success) {
          setSuccess(true)
          // Refresh page after a brief delay to hide guest form and show member links
          setTimeout(() => {
            router.refresh()
          }, 1500)
        } else {
          setError(res.error)
        }
      } catch (err) {
        console.error("Guest signup error:", err)
        setError("An unexpected error occurred during account setup.")
      } finally {
        setIsSubmitting(false)
      }
    },
    [orderId, password, router],
  )

  const handleSubmitClick = useCallback(
    (e: React.SyntheticEvent<HTMLFormElement>) => {
      void handleSubmit(e)
    },
    [handleSubmit],
  )

  const handlePasswordChange = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      setPassword(e.target.value)
    },
    [],
  )

  if (success) {
    return (
      <div className='rounded-3xl border border-success/30 bg-success/5 p-6 text-center space-y-4 shadow-sm animate-fadeIn'>
        <div className='mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-success/15 text-success'>
          <TbCheck className='h-6 w-6' />
        </div>
        <div className='space-y-1.5'>
          <h4 className='text-base font-bold text-ink'>Account Created!</h4>
          <p className='text-sm text-ink-muted leading-relaxed max-w-xs mx-auto'>
            Your profile has been created successfully. Linking your order
            details...
          </p>
        </div>
      </div>
    )
  }

  return (
    <div className='rounded-3xl border border-border/50 bg-surface p-6 shadow-sm space-y-4 animate-fadeIn'>
      <div className='flex items-center gap-3 border-b border-border/10 pb-4'>
        <div className='flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-primary/10 text-primary'>
          <TbLock className='h-5 w-5' />
        </div>
        <div>
          <h4 className='text-sm font-bold text-ink'>
            Claim Your Order History
          </h4>
          <p className='text-xs text-ink-muted leading-relaxed mt-0.5'>
            Set a password to instantly register and track this delivery.
          </p>
        </div>
      </div>

      <form onSubmit={handleSubmitClick} className='space-y-4 pt-2'>
        <div>
          <label
            htmlFor='signup-email'
            className='block text-xs font-semibold uppercase tracking-wider text-ink-muted mb-1.5'
          >
            Email Address
          </label>
          <input
            id='signup-email'
            type='email'
            disabled
            value={email}
            className='w-full rounded-2xl border border-border/40 bg-surface-variant/30 px-4 py-3 text-sm text-ink-muted cursor-not-allowed font-medium'
          />
        </div>

        <div>
          <label
            htmlFor='signup-password'
            className='block text-xs font-semibold uppercase tracking-wider text-ink-muted mb-1.5'
          >
            Choose Password
          </label>
          <input
            id='signup-password'
            type='password'
            required
            placeholder='Minimum 6 characters'
            value={password}
            onChange={handlePasswordChange}
            className='w-full rounded-2xl border border-border/40 bg-surface px-4 py-3 text-sm text-ink focus:border-primary focus:outline-none transition-colors duration-200'
          />
        </div>

        {error && (
          <div className='rounded-xl bg-error-bg text-error p-3 text-sm font-medium border border-error/20 flex items-center gap-2'>
            <TbAlertCircle className='h-5 w-5 shrink-0' />
            <span>{error}</span>
          </div>
        )}

        <Button
          type='submit'
          disabled={isSubmitting}
          className='w-full h-11 rounded-2xl text-sm font-semibold gap-2 mt-2'
        >
          {isSubmitting ? (
            <>
              <TbLoader className='h-4 w-4 animate-spin' />
              Creating Account...
            </>
          ) : (
            "Create Account"
          )}
        </Button>
      </form>
    </div>
  )
}
