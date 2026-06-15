'use client'

import { Alert } from '@components/ui/alert'
import { Button } from '@components/ui/button'
import { Input } from '@/components/ui/inputs/input'
import { createClient } from '@lib/supabase/client'
import type { Json } from '@app-types/database'
import { useState } from 'react'

type ProfileFormProps = {
  initialData: {
    firstName: string
    lastName: string
    phone: string
    address: {
      street?: string
      city?: string
      county?: string
      postal_code?: string
      country?: string
    }
  }
}

export function ProfileForm({ initialData }: ProfileFormProps) {
  const address = initialData.address || {}
  const [firstName, setFirstName] = useState(initialData.firstName)
  const [lastName, setLastName] = useState(initialData.lastName)
  const [phone, setPhone] = useState(initialData.phone)
  const [street, setStreet] = useState(address.street || '')
  const [city, setCity] = useState(address.city || '')
  const [county, setCounty] = useState(address.county || '')
  const [postalCode, setPostalCode] = useState(address.postal_code || '')
  const [country, setCountry] = useState(address.country || 'Kenya')
  const [saving, setSaving] = useState(false)
  const [message, setMessage] = useState<{
    type: 'success' | 'error'
    text: string
  } | null>(null)

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setMessage(null)

    const trimmedFirstName = firstName.trim()
    const trimmedLastName = lastName.trim()
    const trimmedPhone = phone.trim()

    if (!trimmedFirstName) {
      setMessage({ type: 'error', text: 'First name is required' })
      return
    }

    if (!trimmedLastName) {
      setMessage({ type: 'error', text: 'Last name is required' })
      return
    }

    const phoneRegex = /^\+?[\d\s-]+$/
    if (trimmedPhone && !phoneRegex.test(trimmedPhone)) {
      setMessage({ type: 'error', text: 'Please enter a valid phone number' })
      return
    }
    const digitCount = trimmedPhone.replace(/\D/g, '').length
    if (trimmedPhone && (digitCount < 9 || digitCount > 15)) {
      setMessage({
        type: 'error',
        text: 'Phone number must contain 9-15 digits',
      })
      return
    }

    setSaving(true)
    try {
      const supabase = createClient()
      const {
        data: { user },
      } = await supabase.auth.getUser()

      if (!user) {
        setMessage({ type: 'error', text: 'Not authenticated' })
        return
      }

      const addressVal: Json = {
        street,
        city,
        county,
        postal_code: postalCode || null,
        country,
      }

      const { data, error } = await supabase
        .from('profiles')
        .update({
          first_name: trimmedFirstName,
          last_name: trimmedLastName,
          phone: trimmedPhone,
          address: addressVal,
        })
        .eq('id', user.id)
        .select()

      if (error) {
        setMessage({ type: 'error', text: error.message })
      } else if (!data || data.length === 0) {
        setMessage({
          type: 'error',
          text: 'Profile record not found.',
        })
      } else {
        setMessage({ type: 'success', text: 'Profile updated successfully!' })
      }
    } catch {
      setMessage({ type: 'error', text: 'Failed to update profile' })
    } finally {
      setSaving(false)
    }
  }

  return (
    <form onSubmit={handleSubmit} className='space-y-4'>
      {message && <Alert variant={message.type}>{message.text}</Alert>}

      <div className='grid grid-cols-1 gap-4 sm:grid-cols-2'>
        <div>
          <label
            htmlFor='firstName'
            className='mb-1 block text-sm text-ink-muted'
          >
            First Name
          </label>
          <Input
            id='firstName'
            type='text'
            value={firstName}
            onChange={e => {
              setFirstName(e.target.value)
            }}
            className='bg-surface'
            placeholder='First name'
          />
        </div>
        <div>
          <label
            htmlFor='lastName'
            className='mb-1 block text-sm text-ink-muted'
          >
            Last Name
          </label>
          <Input
            id='lastName'
            type='text'
            value={lastName}
            onChange={e => {
              setLastName(e.target.value)
            }}
            className='bg-surface'
            placeholder='Last name'
          />
        </div>
      </div>

      <div>
        <label htmlFor='phone' className='mb-1 block text-sm text-ink-muted'>
          Phone
        </label>
        <Input
          id='phone'
          type='tel'
          value={phone}
          onChange={e => {
            setPhone(e.target.value)
          }}
          className='bg-surface'
          placeholder='+254...'
        />
      </div>

      <hr className='border-border' />
      <h3 className='text-sm font-medium text-ink'>Address</h3>

      <div>
        <label htmlFor='street' className='mb-1 block text-sm text-ink-muted'>
          Street
        </label>
        <Input
          id='street'
          type='text'
          value={street}
          onChange={e => {
            setStreet(e.target.value)
          }}
          className='bg-surface'
          placeholder='Street address'
        />
      </div>

      <div className='grid grid-cols-1 gap-4 sm:grid-cols-2'>
        <div>
          <label htmlFor='city' className='mb-1 block text-sm text-ink-muted'>
            City
          </label>
          <Input
            id='city'
            type='text'
            value={city}
            onChange={e => {
              setCity(e.target.value)
            }}
            className='bg-surface'
            placeholder='City'
          />
        </div>
        <div>
          <label htmlFor='county' className='mb-1 block text-sm text-ink-muted'>
            County
          </label>
          <Input
            id='county'
            type='text'
            value={county}
            onChange={e => {
              setCounty(e.target.value)
            }}
            className='bg-surface'
            placeholder='County'
          />
        </div>
      </div>

      <div className='grid grid-cols-1 gap-4 sm:grid-cols-2'>
        <div>
          <label
            htmlFor='postalCode'
            className='mb-1 block text-sm text-ink-muted'
          >
            Postal Code
          </label>
          <Input
            id='postalCode'
            type='text'
            value={postalCode}
            onChange={e => {
              setPostalCode(e.target.value)
            }}
            className='bg-surface'
            placeholder='Postal code (optional)'
          />
        </div>
        <div>
          <label
            htmlFor='country'
            className='mb-1 block text-sm text-ink-muted'
          >
            Country
          </label>
          <Input
            id='country'
            type='text'
            value={country}
            onChange={e => {
              setCountry(e.target.value)
            }}
            className='bg-surface'
            placeholder='Country'
          />
        </div>
      </div>

      <Button type='submit' variant='premium' disabled={saving}>
        {saving ? 'Saving...' : 'Save Changes'}
      </Button>
    </form>
  )
}
