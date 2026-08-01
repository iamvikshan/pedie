"use client"

import { useCallback, useRef, useState } from "react"
import { IconMailForward } from "@tabler/icons-react"
import { Button } from "@/components/ui/button"
import { resendPaymentReceipt } from "@lib/actions/notifications"

export function ResendReceiptButton({ orderId }: { orderId: string }) {
  const [isSending, setIsSending] = useState(false)
  const [cooldown, setCooldown] = useState(0)
  const [message, setMessage] = useState<string | null>(null)
  const [isError, setIsError] = useState(false)
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null)

  const startCooldown = useCallback((seconds: number) => {
    setCooldown(seconds)
    if (timerRef.current) clearInterval(timerRef.current)
    timerRef.current = setInterval(() => {
      setCooldown(current => {
        if (current <= 1) {
          if (timerRef.current) clearInterval(timerRef.current)
          return 0
        }
        return current - 1
      })
    }, 1000)
  }, [])

  const resend = useCallback(async () => {
    setIsSending(true)
    setMessage(null)
    try {
      const res = await resendPaymentReceipt(orderId)
      if (res.success) {
        setIsError(false)
        setMessage("Sent — check your inbox (and spam) in a moment.")
        startCooldown(60)
      } else {
        setIsError(true)
        setMessage(res.error)
        if (res.retryAfterSeconds) startCooldown(res.retryAfterSeconds)
      }
    } catch (error) {
      console.error({
        error,
        context: {
          function: "ResendReceiptButton.resend",
          orderId,
          condition: "resend receipt error",
        },
      })
      setIsError(true)
      setMessage("Something went wrong. Please try again shortly.")
    } finally {
      setIsSending(false)
    }
  }, [orderId, startCooldown])

  const handleClick = useCallback(() => {
    void resend()
  }, [resend])

  return (
    <div className='flex flex-col gap-2'>
      <Button
        type='button'
        variant='ghost'
        size='sm'
        onClick={handleClick}
        disabled={isSending || cooldown > 0}
        loading={isSending}
        className='text-primary hover:bg-primary/10 gap-1.5'
      >
        <IconMailForward className='size-4' />
        {cooldown > 0 ? `Resend available in ${cooldown}s` : "Resend receipt"}
      </Button>
      {message && (
        <p
          className={`text-xs ${isError ? "text-destructive" : "text-success"}`}
        >
          {message}
        </p>
      )}
    </div>
  )
}
