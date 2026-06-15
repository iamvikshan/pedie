'use client'

import { useAuth } from '@components/auth/authProvider'
import { CheckoutSteps } from '@components/checkout/checkoutSteps'
import { MpesaPayment } from '@components/checkout/mpesaPayment'
import type { PaymentMethod, ShippingData } from '@app-types/ui/checkout'
import { PaymentSelector } from '@components/checkout/paymentSelector'
import { PaypalPayment } from '@components/checkout/paypalPayment'
import { ShippingForm } from '@components/checkout/shippingForm'
import { Alert } from '@components/ui/alert'
import { Button } from '@components/ui/button'
import { formatKes } from '@/lib/pricing'
import { useBagStore } from '@lib/bag/store'
import { useRouter } from 'next/navigation'
import { useCallback, useEffect, useState } from 'react'

const SHIPPING_FEE = 0 // Free shipping for now

export default function CheckoutPage() {
  const router = useRouter()
  const { user, loading } = useAuth()
  const items = useBagStore(s => s.items)
  const getTotal = useBagStore(s => s.getTotal)
  const getDepositTotal = useBagStore(s => s.getDepositTotal)
  const clearBag = useBagStore(s => s.clearBag)

  const [step, setStep] = useState(1)
  const [shipping, setShipping] = useState<ShippingData | null>(null)
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('mpesa')
  const [orderId, setOrderId] = useState<string | null>(null)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!loading && !user) {
      router.push('/auth?next=/account/checkout')
    }
  }, [user, loading, router])

  const subtotal = getTotal()
  const depositTotal = getDepositTotal()
  const total = subtotal + SHIPPING_FEE

  const handleShippingSubmit = useCallback((data: ShippingData) => {
    setShipping(data)
    setStep(2)
  }, [])

  const handleCreateOrder = useCallback(async () => {
    if (!shipping) return
    setIsSubmitting(true)
    setError(null)

    try {
      const orderItems = items.map(listing => ({
        listing_id: listing.id,
        quantity: 1,
      }))

      const res = await fetch('/api/orders', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          items: orderItems,
          shippingAddress: {
            full_name: shipping.fullName,
            phone: shipping.phone,
            street: shipping.address,
            city: shipping.city,
            county: shipping.county,
            postal_code: shipping.postalCode || undefined,
            country: 'Kenya',
            notes: shipping.notes || undefined,
          },
          paymentMethod,
        }),
      })

      const data = await res.json()
      if (!res.ok) throw new Error(data.error || 'Failed to create order')

      setOrderId(data.orderId)
      setStep(3)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create order')
    } finally {
      setIsSubmitting(false)
    }
  }, [shipping, items, paymentMethod])

  const handlePaymentSuccess = useCallback(
    (receipt: string) => {
      router.push(
        `/account/checkout/confirmation?orderId=${orderId}&receipt=${encodeURIComponent(receipt)}`
      )
      // Clear bag after navigation is initiated - React won't re-render before navigation
      setTimeout(() => {
        clearBag()
      }, 100)
    },
    [clearBag, router, orderId]
  )

  const handlePaymentError = useCallback((msg: string) => {
    setError(msg)
  }, [])

  // Show loading while checking auth
  if (loading) {
    return (
      <div className='mx-auto max-w-2xl px-4 py-16 text-center'>
        <p className='text-ink-muted'>Loading...</p>
      </div>
    )
  }

  // Don't render checkout if not authenticated (redirect is happening via useEffect)
  if (!user) {
    return (
      <div className='mx-auto max-w-2xl px-4 py-16 text-center'>
        <p className='text-ink-muted'>Redirecting to sign in...</p>
      </div>
    )
  }

  if (items.length === 0 && !orderId) {
    return (
      <div className='mx-auto max-w-2xl px-4 py-16 text-center'>
        <h1 className='text-2xl font-bold text-ink'>Your bag is empty</h1>
        <p className='mt-2 text-ink-muted'>
          Add some items before checking out.
        </p>
        <Button
          variant='secondary'
          className='mt-6'
          onClick={() => {
            router.push('/shop')
          }}
        >
          Browse Products
        </Button>
      </div>
    )
  }

  return (
    <div className='mx-auto max-w-3xl px-4 py-8'>
      <h1 className='mb-6 text-2xl font-bold text-ink'>Checkout</h1>

      <CheckoutSteps currentStep={step} />

      {error && (
        <Alert
          variant='error'
          className='mb-6 flex justify-between items-center'
        >
          <span>{error}</span>
          <Button
            variant='ghost'
            size='sm'
            onClick={() => {
              setError(null)
            }}
            className='underline font-medium hover:opacity-80 transition-opacity'
          >
            Dismiss
          </Button>
        </Alert>
      )}

      {/* Order Summary Sidebar */}
      <div className='mb-8 rounded-lg border border-border bg-surface-variant p-4'>
        <h3 className='text-sm font-medium text-ink-muted mb-2'>
          Order Summary ({items.length} {items.length === 1 ? 'item' : 'items'})
        </h3>
        <div className='space-y-1 text-sm'>
          <div className='flex justify-between text-ink'>
            <span>Subtotal</span>
            <span>{formatKes(subtotal)}</span>
          </div>
          <div className='flex justify-between text-ink'>
            <span>Shipping</span>
            <span>{SHIPPING_FEE === 0 ? 'Free' : formatKes(SHIPPING_FEE)}</span>
          </div>
          <div className='flex justify-between font-semibold text-ink border-t border-border pt-1 mt-1'>
            <span>Total</span>
            <span>{formatKes(total)}</span>
          </div>
          <div className='flex justify-between text-primary'>
            <span>Deposit Due Now</span>
            <span>{formatKes(depositTotal)}</span>
          </div>
        </div>
      </div>

      {/* Step 1: Shipping */}
      {step === 1 && (
        <ShippingForm
          onSubmit={handleShippingSubmit}
          {...(shipping
            ? {
                initialData: (() => {
                  const data: Partial<ShippingData> = {
                    fullName: shipping.fullName,
                    phone: shipping.phone,
                    address: shipping.address,
                    city: shipping.city,
                    county: shipping.county,
                    postalCode: shipping.postalCode,
                  }
                  if (shipping.notes) {
                    data.notes = shipping.notes
                  }
                  return data
                })(),
              }
            : {})}
        />
      )}

      {/* Step 2: Payment Method Selection */}
      {step === 2 && (
        <div className='space-y-6'>
          <PaymentSelector
            selected={paymentMethod}
            onSelect={setPaymentMethod}
          />

          <div className='flex gap-4'>
            <Button
              variant='secondary'
              onClick={() => {
                setStep(1)
              }}
            >
              Back
            </Button>
            <Button
              variant='primary'
              className='flex-1'
              onClick={
                orderId
                  ? () => {
                      setStep(3)
                    }
                  : handleCreateOrder
              }
              disabled={isSubmitting}
            >
              {isSubmitting ? 'Creating Order...' : 'Continue to Payment'}
            </Button>
          </div>
        </div>
      )}

      {/* Step 3: Payment */}
      {step === 3 && orderId && (
        <div className='space-y-6'>
          <div className='rounded-lg border border-border bg-surface-variant p-4'>
            <p className='text-sm text-ink-muted'>
              Order{' '}
              <span className='font-mono text-ink'>
                {orderId.slice(0, 8)}...
              </span>{' '}
              created. Complete your deposit payment below.
            </p>
          </div>

          {paymentMethod === 'mpesa' ? (
            <MpesaPayment
              amount={depositTotal}
              orderId={orderId}
              onSuccess={handlePaymentSuccess}
              onError={handlePaymentError}
              {...(shipping?.phone ? { phone: shipping.phone } : {})}
            />
          ) : (
            <PaypalPayment
              orderId={orderId}
              onSuccess={handlePaymentSuccess}
              onError={handlePaymentError}
            />
          )}

          <Button
            variant='secondary'
            onClick={() => {
              // Keep orderId intact so the existing order is reused on re-payment
              setStep(2)
            }}
            className='w-full'
          >
            Change Payment Method
          </Button>
        </div>
      )}
    </div>
  )
}
