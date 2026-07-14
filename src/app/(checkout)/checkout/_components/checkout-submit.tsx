"use client"

import React, { useState, useTransition, useCallback } from "react"
import { useRouter } from "next/navigation"
import { submitOrder } from "@/lib/actions/orders"
import { Alert } from "@components/ui/alert"
import { Button } from "@components/ui/button"
import { TbLock } from "react-icons/tb"

type CheckoutSubmitProps = {
  orderId: string
  contactEmail: string | null
  contactPhone: string | null
  shippingAddress: unknown
  itemsCount: number
}

export function CheckoutSubmit({
  orderId,
  contactEmail,
  contactPhone,
  shippingAddress,
  itemsCount,
}: CheckoutSubmitProps) {
  const router = useRouter()
  const [isPending, startTransition] = useTransition()
  const [error, setError] = useState<string | null>(null)

  const isContactCompleted = !!contactEmail && !!contactPhone
  const isShippingCompleted = !!shippingAddress
  const hasItems = itemsCount > 0

  const isDisabled =
    !isContactCompleted || !isShippingCompleted || !hasItems || isPending

  const handlePlaceOrder = useCallback(() => {
    if (isDisabled) return
    setError(null)

    startTransition(async () => {
      const res = await submitOrder(orderId)
      if (res.success) {
        router.refresh()
      } else {
        setError(res.error)
      }
    })
  }, [isDisabled, orderId, router])

  return (
    <div className='space-y-4 w-full'>
      {error && (
        <Alert variant='error' className='animate-fadeIn'>
          {error}
        </Alert>
      )}

      <Button
        type='button'
        variant='checkout'
        size='lg'
        shape='rounded'
        onClick={handlePlaceOrder}
        disabled={isDisabled}
        status={isPending ? "loading" : "idle"}
        loadingText='Processing Order...'
        leadingIcon={<TbLock className='h-5 w-5' />}
        className='w-full cursor-pointer shadow-md rounded-2xl font-bold py-4 h-14'
      >
        Submit & Proceed to Payment
      </Button>
    </div>
  )
}
