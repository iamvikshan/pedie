'use client'

import { Button } from '@components/ui/button'
import { Input } from '@/components/ui/inputs/input'
import { useState } from 'react'
import { Textarea } from '@/components/ui/inputs/textarea'

type TrackingFormProps = {
  orderId: string
  initialTracking?: Record<string, string> | null
  initialNotes?: string | null
  onTrackingChanged?: (
    trackingInfo: Record<string, string>,
    notes: string
  ) => void
}

export function TrackingForm({
  orderId,
  initialTracking,
  initialNotes,
  onTrackingChanged,
}: TrackingFormProps) {
  const [carrier, setCarrier] = useState(initialTracking?.carrier ?? '')
  const [trackingNumber, setTrackingNumber] = useState(
    initialTracking?.tracking_number ?? ''
  )
  const [estimatedDelivery, setEstimatedDelivery] = useState(
    initialTracking?.estimated_delivery ?? ''
  )
  const [notes, setNotes] = useState(initialNotes ?? '')
  const [loading, setLoading] = useState(false)
  const [message, setMessage] = useState<string | null>(null)
  const [isError, setIsError] = useState(false)

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setLoading(true)
    setMessage(null)
    setIsError(false)

    try {
      const trackingInfo: Record<string, string> = {}
      if (carrier) trackingInfo.carrier = carrier
      if (trackingNumber) trackingInfo.tracking_number = trackingNumber
      if (estimatedDelivery) trackingInfo.estimated_delivery = estimatedDelivery

      const res = await fetch(`/api/admin/orders/${orderId}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          tracking_info: trackingInfo,
          notes: notes || undefined,
        }),
      })

      if (!res.ok) {
        let errorMessage = 'Failed to update tracking'
        try {
          const data = await res.json()
          errorMessage = data.error ?? errorMessage
        } catch {
          // Response was not JSON
        }
        throw new Error(errorMessage)
      }

      setMessage('Tracking information saved')
      if (onTrackingChanged) {
        onTrackingChanged(trackingInfo, notes)
      }
    } catch (error) {
      setIsError(true)
      setMessage(
        error instanceof Error ? error.message : 'Failed to update tracking'
      )
    } finally {
      setLoading(false)
    }
  }

  return (
    <form
      onSubmit={handleSubmit}
      className='rounded-lg border border-border bg-surface-variant p-4'
    >
      <h3 className='mb-3 font-medium text-ink'>Tracking Information</h3>
      <div className='space-y-3'>
        <div>
          <label
            htmlFor='carrier'
            className='mb-1 block text-sm text-ink-muted'
          >
            Carrier
          </label>
          <Input
            id='carrier'
            type='text'
            value={carrier}
            onChange={e => {
              setCarrier(e.target.value)
            }}
            placeholder='e.g. DHL, FedEx'
          />
        </div>
        <div>
          <label
            htmlFor='tracking-number'
            className='mb-1 block text-sm text-ink-muted'
          >
            Tracking Number
          </label>
          <Input
            id='tracking-number'
            type='text'
            value={trackingNumber}
            onChange={e => {
              setTrackingNumber(e.target.value)
            }}
            placeholder='Tracking number'
          />
        </div>
        <div>
          <label
            htmlFor='estimated-delivery'
            className='mb-1 block text-sm text-ink-muted'
          >
            Estimated Delivery
          </label>
          <Input
            id='estimated-delivery'
            type='date'
            value={estimatedDelivery}
            onChange={e => {
              setEstimatedDelivery(e.target.value)
            }}
          />
        </div>
        <div>
          <label htmlFor='notes' className='mb-1 block text-sm text-ink-muted'>
            Notes
          </label>
          <Textarea
            id='notes'
            value={notes}
            onChange={e => {
              setNotes(e.target.value)
            }}
            placeholder='Internal notes'
            rows={3}
            size='md'
          />
        </div>
        <Button type='submit' disabled={loading} variant='premium'>
          {loading ? 'Saving…' : 'Save Tracking'}
        </Button>
        {message && (
          <p className={`text-sm ${isError ? 'text-error' : 'text-success'}`}>
            {message}
          </p>
        )}
      </div>
    </form>
  )
}
