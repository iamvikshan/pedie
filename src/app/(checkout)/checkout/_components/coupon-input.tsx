"use client"

import { useState, useCallback, useEffect, useTransition } from "react"
import { Input } from "@/components/ui/inputs/field"
import { Button } from "@/components/ui/banned-button"
import { Alert } from "@/components/ui/alert"
import { applyCoupon } from "@/lib/actions/orders"
import { TbLoader2, TbTicket, TbTrash } from "react-icons/tb"

type CouponInputProps = {
  orderId: string
  activeCoupon: string | null
}

export function CouponInput({ orderId, activeCoupon }: CouponInputProps) {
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
        if (!res.success) {
          setError(res.error)
        }
      })
    },
    [orderId, code],
  )

  const handleRemove = useCallback(() => {
    setError(null)
    startTransition(async () => {
      const res = await applyCoupon(orderId, null)
      if (res.success) {
        setCode("")
      } else {
        setError(res.error)
      }
    })
  }, [orderId])

  return (
    <div className='space-y-3'>
      {activeCoupon ? (
        <div className='flex items-center justify-between rounded-2xl border border-primary/20 bg-primary/5 p-3.5 animate-fadeIn'>
          <div className='flex items-center gap-2.5'>
            <TbTicket className='h-5 w-5 text-primary shrink-0' />
            <div>
              <span className='text-xs font-semibold text-primary uppercase tracking-wider'>
                Active Promo
              </span>
              <p className='text-sm font-bold text-ink tracking-tight'>
                {activeCoupon}
              </p>
            </div>
          </div>
          <Button
            type='button'
            variant='ghost'
            size='sm'
            onClick={handleRemove}
            disabled={isPending}
            className='text-ink-muted hover:text-error hover:bg-error/5 h-8 w-8 p-0 shrink-0'
          >
            {isPending ? (
              <TbLoader2 className='h-4 w-4 animate-spin' />
            ) : (
              <TbTrash className='h-4 w-4' />
            )}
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
            disabled={isPending || !code.trim()}
            className='shrink-0 rounded-2xl h-10 px-4 font-semibold text-sm'
          >
            {isPending ? (
              <TbLoader2 className='h-4 w-4 animate-spin' />
            ) : (
              "Apply"
            )}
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
