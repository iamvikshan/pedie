'use client'

import { Button } from '@components/ui/button'
import { Input } from '@/components/ui/inputs/input'
import { useState } from 'react'
import { Textarea } from '@/components/ui/inputs/textarea'

import type { ShippingData, ShippingFormProps } from '@app-types/ui/checkout'

/** Validate Kenyan phone: +254XXXXXXXXX, 07XXXXXXXX, or 01XXXXXXXX */
export function validateKenyanPhone(phone: string): boolean {
  const cleaned = phone.replace(/[\s-]/g, '')
  return /^(\+?254|0)(7|1)\d{8}$/.test(cleaned)
}

export function ShippingForm({ onSubmit, initialData }: ShippingFormProps) {
  const [form, setForm] = useState<ShippingData>({
    full_name: initialData?.full_name ?? '',
    phone: initialData?.phone ?? '',
    street: initialData?.street ?? '',
    city: initialData?.city ?? '',
    county: initialData?.county ?? '',
    postal_code: initialData?.postal_code ?? '',
    notes: initialData?.notes ?? '',
    country: initialData?.country ?? 'Kenya',
  })
  const [errors, setErrors] = useState<
    Partial<Record<keyof ShippingData, string>>
  >({})

  const validate = (): boolean => {
    const newErrors: Partial<Record<keyof ShippingData, string>> = {}
    if (!form.full_name.trim()) newErrors.full_name = 'Full name is required'
    if (!form.phone.trim()) {
      newErrors.phone = 'Phone number is required'
    } else if (!validateKenyanPhone(form.phone)) {
      newErrors.phone = 'Enter a valid Kenyan phone number (+254... or 07...)'
    }
    if (!form.street.trim()) newErrors.street = 'Address is required'
    if (!form.city.trim()) newErrors.city = 'City is required'
    if (!form.county.trim()) newErrors.county = 'County is required'
    setErrors(newErrors)
    return Object.keys(newErrors).length === 0
  }

  const handleSubmit = (e: React.SyntheticEvent) => {
    e.preventDefault()
    if (validate()) {
      const trimmed: ShippingData = {
        ...form,
        full_name: form.full_name.trim(),
        street: form.street.trim(),
        city: form.city.trim(),
        county: form.county.trim(),
        postal_code: form.postal_code?.trim()
          ? form.postal_code.trim()
          : undefined,
        notes: form.notes?.trim() ? form.notes.trim() : null,
        country: form.country,
      }
      onSubmit(trimmed)
    }
  }

  const updateField = (field: keyof ShippingData, value: string) => {
    setForm(prev => ({ ...prev, [field]: value }))
    if (errors[field]) setErrors(prev => ({ ...prev, [field]: undefined }))
  }

  return (
    <form onSubmit={handleSubmit} className='space-y-4'>
      <h2 className='text-lg font-semibold text-ink'>Shipping Information</h2>

      <div>
        <label
          htmlFor='full_name'
          className='block text-sm font-medium text-ink-muted mb-1'
        >
          Full Name *
        </label>
        <Input
          id='full_name'
          type='text'
          value={form.full_name}
          onChange={e => {
            updateField('full_name', e.target.value)
          }}
        />
        {errors.full_name && (
          <p className='mt-1 text-sm text-error'>{errors.full_name}</p>
        )}
      </div>

      <div>
        <label
          htmlFor='phone'
          className='block text-sm font-medium text-ink-muted mb-1'
        >
          Phone Number *
        </label>
        <Input
          id='phone'
          type='tel'
          placeholder='+254 7XX XXX XXX'
          value={form.phone}
          onChange={e => {
            updateField('phone', e.target.value)
          }}
        />
        {errors.phone && (
          <p className='mt-1 text-sm text-error'>{errors.phone}</p>
        )}
      </div>

      <div>
        <label
          htmlFor='street'
          className='block text-sm font-medium text-ink-muted mb-1'
        >
          Street Address *
        </label>
        <Input
          id='street'
          type='text'
          value={form.street}
          onChange={e => {
            updateField('street', e.target.value)
          }}
        />
        {errors.street && (
          <p className='mt-1 text-sm text-error'>{errors.street}</p>
        )}
      </div>

      <div className='grid grid-cols-2 gap-4'>
        <div>
          <label
            htmlFor='city'
            className='block text-sm font-medium text-ink-muted mb-1'
          >
            City *
          </label>
          <Input
            id='city'
            type='text'
            value={form.city}
            onChange={e => {
              updateField('city', e.target.value)
            }}
          />
          {errors.city && (
            <p className='mt-1 text-sm text-error'>{errors.city}</p>
          )}
        </div>
        <div>
          <label
            htmlFor='county'
            className='block text-sm font-medium text-ink-muted mb-1'
          >
            County *
          </label>
          <Input
            id='county'
            type='text'
            value={form.county}
            onChange={e => {
              updateField('county', e.target.value)
            }}
          />
          {errors.county && (
            <p className='mt-1 text-sm text-error'>{errors.county}</p>
          )}
        </div>
      </div>

      <div>
        <label
          htmlFor='postal_code'
          className='block text-sm font-medium text-ink-muted mb-1'
        >
          Postal Code
        </label>
        <Input
          id='postal_code'
          type='text'
          value={form.postal_code ?? ''}
          onChange={e => {
            updateField('postal_code', e.target.value)
          }}
        />
      </div>

      <div>
        <label
          htmlFor='notes'
          className='block text-sm font-medium text-ink-muted mb-1'
        >
          Delivery Notes
        </label>
        <Textarea
          id='notes'
          rows={3}
          value={form.notes ?? ''}
          onChange={e => {
            updateField('notes', e.target.value)
          }}
          placeholder='Any special delivery instructions...'
          size='md'
        />
      </div>

      <Button type='submit' variant='primary' className='w-full'>
        Continue to Payment
      </Button>
    </form>
  )
}
