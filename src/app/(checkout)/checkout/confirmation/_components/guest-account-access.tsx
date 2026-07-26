"use client"

import { claimGuestOrders } from "@lib/actions/order-claim"
import { AUTH_DISABLED } from "@/config"
import { Button } from "@components/ui/banned-button"
import { useRouter } from "next/navigation"
import { useCallback, useState } from "react"
import { TbAlertCircle, TbCheck, TbLock, TbLoader } from "react-icons/tb"

type GuestAccountAccessProps = {
  orderId: string
  email: string
  isAuthenticated: boolean
}

export function GuestAccountAccess({
  orderId,
  email,
  isAuthenticated,
}: GuestAccountAccessProps) {
  const router = useRouter()
  const [isLinking, setIsLinking] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [linked, setLinked] = useState(false)

  const confirmationPath = `/checkout/confirmation?orderId=${encodeURIComponent(orderId)}`
  const authParams = `next=${encodeURIComponent(confirmationPath)}&email=${encodeURIComponent(email)}`

  const handleLink = useCallback(() => {
    void (async () => {
      setIsLinking(true)
      setError(null)
      const result = await claimGuestOrders()
      if (!result.success) {
        setError(result.error)
        setIsLinking(false)
        return
      }
      setLinked(true)
      router.refresh()
    })()
  }, [router])

  if (linked) {
    return (
      <div className='rounded-3xl border border-success/30 bg-success/5 p-6 text-center space-y-3 shadow-sm'>
        <TbCheck className='mx-auto h-8 w-8 text-success' />
        <h4 className='text-base font-bold text-ink'>Order linked</h4>
        <p className='text-sm text-ink-muted'>
          This order is now available from your account.
        </p>
      </div>
    )
  }

  // Accounts are disabled: don't offer sign-in/create. Reassure instead —
  // mirrors the receipt email's note.
  if (AUTH_DISABLED) {
    return (
      <div className='rounded-3xl border border-border/50 bg-surface p-6 shadow-sm space-y-3'>
        <div className='flex items-center gap-3'>
          <div className='flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-primary/10 text-primary'>
            <TbLock className='h-5 w-5' />
          </div>
          <h4 className='text-sm font-bold text-ink'>Your order is safe</h4>
        </div>
        <p className='text-sm leading-relaxed text-ink-muted'>
          No account needed right now — we've emailed your receipt to{" "}
          <span className='font-semibold text-ink'>{email}</span> and we'll keep
          you posted on every update. Account sign-in is coming soon; just reply
          to that email if you need anything.
        </p>
      </div>
    )
  }

  return (
    <div className='rounded-3xl border border-border/50 bg-surface p-6 shadow-sm space-y-4'>
      <div className='flex items-center gap-3 border-b border-border/10 pb-4'>
        <div className='flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-primary/10 text-primary'>
          <TbLock className='h-5 w-5' />
        </div>
        <div>
          <h4 className='text-sm font-bold text-ink'>
            Keep this order with you
          </h4>
          <p className='mt-0.5 text-xs leading-relaxed text-ink-muted'>
            Link it only after you securely access an account.
          </p>
        </div>
      </div>

      {isAuthenticated ? (
        <>
          <p className='text-sm leading-relaxed text-ink-muted'>
            You are signed in. Link this guest checkout to your account without
            changing its payment or delivery details.
          </p>
          <Button
            type='button'
            onClick={handleLink}
            disabled={isLinking}
            className='h-11 w-full rounded-2xl text-sm font-semibold gap-2'
          >
            {isLinking ? (
              <>
                <TbLoader className='h-4 w-4 animate-spin' />
                Linking order...
              </>
            ) : (
              "Link to My Account"
            )}
          </Button>
        </>
      ) : (
        <>
          <p className='text-sm leading-relaxed text-ink-muted'>
            Already registered? Sign in with {email}. New to Pedie? Create an
            account. Your order links after authentication, never from the email
            address alone.
          </p>
          <div className='grid gap-3 sm:grid-cols-2'>
            <Button
              href={`/auth?tab=signin&${authParams}`}
              variant='secondary'
              className='h-11 rounded-2xl text-sm font-semibold'
            >
              Sign In
            </Button>
            <Button
              href={`/auth?tab=signup&${authParams}`}
              className='h-11 rounded-2xl text-sm font-semibold'
            >
              Create Account
            </Button>
          </div>
        </>
      )}

      {error && (
        <div className='flex items-center gap-2 rounded-xl border border-error/20 bg-error-bg p-3 text-sm font-medium text-error'>
          <TbAlertCircle className='h-5 w-5 shrink-0' />
          <span>{error}</span>
        </div>
      )}
    </div>
  )
}
