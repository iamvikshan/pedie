"use client"

import { Alert } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { applyCoupon } from "@lib/api/orders"
import { useRouter } from "next/navigation"
import { useCallback, useEffect, useState, useTransition } from "react"
import { IconTicket, IconTrash } from "@tabler/icons-react"

type CouponInputProps = {
  orderId: string
  activeCoupon: string | null
}

export function CouponInput({ orderId, activeCoupon }: CouponInputProps) {
  const router = useRouter()
  const [code, setCode] = useState("")
  const [error, setError] = useState<string | null>(null)
  const [isPending, startTransition] = useTransition()

  useEffect(() => {
    setCode(activeCoupon ?? "")
  }, [activeCoupon])

  const handleInputChange = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      setCode(e.target.value)
      setError(null)
    },
    [],
  )

  const handleSubmit = useCallback(
    (e: React.SyntheticEvent) => {
      e.preventDefault()
      if (!code.trim()) return

      setError(null)
      startTransition(async () => {
        const res = await applyCoupon(orderId, code.trim())
        if (res.success) {
          router.refresh()
        } else {
          setError(res.error)
        }
      })
    },
    [orderId, code, router],
  )

  const handleRemove = useCallback(() => {
    setError(null)
    startTransition(async () => {
      const res = await applyCoupon(orderId, null)
      if (res.success) {
        setCode("")
        router.refresh()
      } else {
        setError(res.error)
      }
    })
  }, [orderId, router])

  return (
    <div className='flex flex-col gap-3'>
      {activeCoupon ? (
        <div className='flex items-center justify-between rounded-2xl border border-primary/20 bg-primary/5 p-3.5 animate-fadeIn'>
          <div className='flex items-center gap-2.5'>
            <IconTicket className='size-5 text-primary shrink-0' />
            <div>
              <span className='text-xs font-semibold text-primary uppercase tracking-wider'>
                Active Promo
              </span>
              <p className='text-sm font-bold text-foreground tracking-tight'>
                {activeCoupon}
              </p>
            </div>
          </div>
          <Button
            type='button'
            variant='ghost'
            size='icon-sm'
            onClick={handleRemove}
            disabled={isPending}
            loading={isPending}
            className='text-muted-foreground hover:text-destructive hover:bg-destructive/10 size-8 p-0 shrink-0'
          >
            <IconTrash className='size-4' />
          </Button>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className='flex gap-2'>
          <Input
            type='text'
            placeholder='Promo code'
            value={code}
            onChange={handleInputChange}
            disabled={isPending}
            className='uppercase font-semibold tracking-wide'
            maxLength={30}
          />
          <Button
            type='submit'
            variant='secondary'
            loading={isPending}
            disabled={isPending || !code.trim()}
            className='shrink-0'
          >
            Apply
          </Button>
        </form>
      )}

      {error && (
        <Alert
          variant='error'
          className='py-2.5 px-3.5 rounded-2xl text-xs font-medium animate-fadeIn'
        >
          {error}
        </Alert>
      )}
    </div>
  )
}
