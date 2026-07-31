"use client"

import { claimGuestOrders } from "@lib/actions/order-claim"
import { AUTH_DISABLED } from "@/config"
import { Button } from "@/components/ui/button"
import { buttonVariants } from "@components/ui/button-variants"
import Link from "next/link"
import { cn } from "@utils/cn"
import { useRouter } from "next/navigation"
import { useCallback, useState } from "react"
import { IconAlertCircle, IconCheck, IconLock } from "@tabler/icons-react"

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
      <div className='rounded-3xl border border-success/30 bg-success/5 p-6 text-center space-y-3 shadow-xs'>
        <IconCheck className='mx-auto size-8 text-success' />
        <h4 className='text-base font-bold text-foreground'>Order linked</h4>
        <p className='text-sm text-muted-foreground'>
          This order is now available from your account.
        </p>
      </div>
    )
  }

  if (AUTH_DISABLED) {
    return (
      <div className='rounded-3xl border border-border bg-card p-6 shadow-xs space-y-3'>
        <div className='flex items-center gap-3'>
          <div className='flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-primary/10 text-primary'>
            <IconLock className='size-5' />
          </div>
          <h4 className='text-sm font-bold text-foreground'>
            Your order is safe
          </h4>
        </div>
        <p className='text-sm leading-relaxed text-muted-foreground'>
          No account needed right now — we&apos;ve emailed your receipt to{" "}
          <span className='font-semibold text-foreground'>{email}</span> and
          we&apos;ll keep you posted on every update. Account sign-in is coming
          soon; just reply to that email if you need anything.
        </p>
      </div>
    )
  }

  return (
    <div className='rounded-3xl border border-border bg-card p-6 shadow-xs flex flex-col gap-4'>
      <div className='flex items-center gap-3 border-b border-border/10 pb-4'>
        <div className='flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-primary/10 text-primary'>
          <IconLock className='size-5' />
        </div>
        <div>
          <h4 className='text-sm font-bold text-foreground'>
            Keep this order with you
          </h4>
          <p className='mt-0.5 text-xs leading-relaxed text-muted-foreground'>
            Link it only after you securely access an account.
          </p>
        </div>
      </div>

      {isAuthenticated ? (
        <>
          <p className='text-sm leading-relaxed text-muted-foreground'>
            You are signed in. Link this guest checkout to your account without
            changing its payment or delivery details.
          </p>
          <Button
            type='button'
            onClick={handleLink}
            disabled={isLinking}
            loading={isLinking}
            className='h-11 w-full rounded-2xl text-sm font-semibold gap-2'
          >
            Link to My Account
          </Button>
        </>
      ) : (
        <>
          <p className='text-sm leading-relaxed text-muted-foreground'>
            Already registered? Sign in with {email}. New to Pedie? Create an
            account. Your order links after authentication, never from the email
            address alone.
          </p>
          <div className='grid gap-3 sm:grid-cols-2'>
            <Link
              href={`/auth?tab=signin&${authParams}`}
              className={cn(
                buttonVariants({ variant: "secondary" }),
                "h-11 rounded-2xl text-sm font-semibold flex items-center justify-center",
              )}
            >
              Sign In
            </Link>
            <Link
              href={`/auth?tab=signup&${authParams}`}
              className={cn(
                buttonVariants({ variant: "default" }),
                "h-11 rounded-2xl text-sm font-semibold flex items-center justify-center",
              )}
            >
              Create Account
            </Link>
          </div>
        </>
      )}

      {error && (
        <div className='flex items-center gap-2 rounded-xl border border-destructive/20 bg-destructive/15 p-3 text-sm font-medium text-destructive'>
          <IconAlertCircle className='size-5 shrink-0' />
          <span>{error}</span>
        </div>
      )}
    </div>
  )
}
