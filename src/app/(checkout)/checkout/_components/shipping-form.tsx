"use client"

import { Button } from "@components/ui/button"
import { Input } from "@/components/ui/inputs/field"
import { useCallback, useState } from "react"
import { z } from "zod"
import { publicPostalAddressesInsertSchema } from "@/schemas/supazod"

// Composed Zod schema leveraging the database base schema under the JSON Airlock Exception
export const shippingAddressSchema = publicPostalAddressesInsertSchema.pick({
  recipient_name: true,
  recipient_phone: true,
  county: true,
  city_or_town: true,
  building_name: true,
  road_or_street: true,
  landmark: true,
  estate_or_suburb: true,
  house_or_office_number: true,
  alternative_phone: true,
})

export type ShippingAddress = z.infer<typeof shippingAddressSchema>

export type ShippingFormProps = {
  onSubmit: (address: ShippingAddress) => void
  initialData?: Partial<ShippingAddress>
}

/** Validate Kenyan phone: +254XXXXXXXXX, 07XXXXXXXX, or 01XXXXXXXX */
export function validateKenyanPhone(phone: string): boolean {
  const cleaned = phone.replace(/[\s-]/g, "")
  return /^(\+?254|0)(7|1)\d{8}$/.test(cleaned)
}

function getInitialFormState(
  initialData: Partial<ShippingAddress> = {},
): ShippingAddress {
  const {
    recipient_name = "",
    recipient_phone = "",
    county = "",
    city_or_town = "",
    building_name = "",
    road_or_street = "",
    landmark = "",
    estate_or_suburb = "",
    house_or_office_number = "",
    alternative_phone = "",
  } = initialData
  return {
    recipient_name,
    recipient_phone,
    county,
    city_or_town,
    building_name,
    road_or_street,
    landmark,
    estate_or_suburb,
    house_or_office_number,
    alternative_phone,
  }
}

function validateAndTrimShippingAddress(form: ShippingAddress): {
  trimmed: ShippingAddress
  errors: Partial<Record<keyof ShippingAddress, string>>
} {
  const trimmed: ShippingAddress = {
    recipient_name: form.recipient_name.trim(),
    recipient_phone: form.recipient_phone.trim(),
    county: form.county.trim(),
    city_or_town: form.city_or_town.trim(),
    building_name: form.building_name.trim(),
    road_or_street: form.road_or_street?.trim()
      ? form.road_or_street.trim()
      : undefined,
    landmark: form.landmark.trim(),
    estate_or_suburb: form.estate_or_suburb.trim(),
    house_or_office_number: form.house_or_office_number.trim(),
    alternative_phone: form.alternative_phone?.trim()
      ? form.alternative_phone.trim()
      : undefined,
  }

  const validation = shippingAddressSchema.safeParse(trimmed)
  const errors: Partial<Record<keyof ShippingAddress, string>> = {}

  if (!validation.success) {
    validation.error.issues.forEach(issue => {
      const path = issue.path[0] as keyof ShippingAddress | undefined
      if (path) {
        errors[path] = issue.message
      }
    })
  }

  if (
    !errors.recipient_phone &&
    !validateKenyanPhone(trimmed.recipient_phone)
  ) {
    errors.recipient_phone =
      "Enter a valid Kenyan phone number (+254... or 07...)"
  }

  if (
    trimmed.alternative_phone &&
    !errors.alternative_phone &&
    !validateKenyanPhone(trimmed.alternative_phone)
  ) {
    errors.alternative_phone =
      "Enter a valid Kenyan alternative phone number (+254... or 07...)"
  }

  return { trimmed, errors }
}

export function ShippingForm({ onSubmit, initialData }: ShippingFormProps) {
  const [form, setForm] = useState<ShippingAddress>(() =>
    getInitialFormState(initialData),
  )
  const [errors, setErrors] = useState<
    Partial<Record<keyof ShippingAddress, string>>
  >({})

  const updateField = useCallback(
    (field: keyof ShippingAddress, value: string) => {
      setForm((prev: ShippingAddress) => ({ ...prev, [field]: value }))
      setErrors(prev => {
        if (prev[field]) return { ...prev, [field]: undefined }
        return prev
      })
    },
    [],
  )

  const handleSubmit = useCallback(
    (e: React.SyntheticEvent) => {
      e.preventDefault()
      const { trimmed, errors: validationErrors } =
        validateAndTrimShippingAddress(form)

      if (Object.keys(validationErrors).length > 0) {
        setErrors(validationErrors)
        return
      }

      onSubmit(trimmed)
    },
    [form, onSubmit],
  )

  const handleRecipientNameChange = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      updateField("recipient_name", e.target.value)
    },
    [updateField],
  )

  const handleRecipientPhoneChange = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      updateField("recipient_phone", e.target.value)
    },
    [updateField],
  )

  const handleCountyChange = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      updateField("county", e.target.value)
    },
    [updateField],
  )

  const handleCityOrTownChange = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      updateField("city_or_town", e.target.value)
    },
    [updateField],
  )

  const handleBuildingNameChange = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      updateField("building_name", e.target.value)
    },
    [updateField],
  )

  const handleRoadOrStreetChange = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      updateField("road_or_street", e.target.value)
    },
    [updateField],
  )

  const handleLandmarkChange = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      updateField("landmark", e.target.value)
    },
    [updateField],
  )

  const handleEstateOrSuburbChange = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      updateField("estate_or_suburb", e.target.value)
    },
    [updateField],
  )

  const handleHouseOrOfficeNumberChange = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      updateField("house_or_office_number", e.target.value)
    },
    [updateField],
  )

  const handleAlternativePhoneChange = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      updateField("alternative_phone", e.target.value)
    },
    [updateField],
  )

  return (
    <form onSubmit={handleSubmit} className='space-y-4'>
      <h2 className='text-lg font-semibold text-ink'>Shipping Information</h2>

      <div>
        <label
          htmlFor='recipient_name'
          className='block text-sm font-medium text-ink-muted mb-1'
        >
          Recipient Name *
        </label>
        <Input
          id='recipient_name'
          type='text'
          value={form.recipient_name}
          onChange={handleRecipientNameChange}
        />
        {errors.recipient_name && (
          <p className='mt-1 text-sm text-error'>{errors.recipient_name}</p>
        )}
      </div>

      <div>
        <label
          htmlFor='recipient_phone'
          className='block text-sm font-medium text-ink-muted mb-1'
        >
          Recipient Phone Number *
        </label>
        <Input
          id='recipient_phone'
          type='tel'
          placeholder='+254 7XX XXX XXX'
          value={form.recipient_phone}
          onChange={handleRecipientPhoneChange}
        />
        {errors.recipient_phone && (
          <p className='mt-1 text-sm text-error'>{errors.recipient_phone}</p>
        )}
      </div>

      <div className='grid grid-cols-2 gap-4'>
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
            onChange={handleCountyChange}
          />
          {errors.county && (
            <p className='mt-1 text-sm text-error'>{errors.county}</p>
          )}
        </div>
        <div>
          <label
            htmlFor='city_or_town'
            className='block text-sm font-medium text-ink-muted mb-1'
          >
            City or Town *
          </label>
          <Input
            id='city_or_town'
            type='text'
            value={form.city_or_town}
            onChange={handleCityOrTownChange}
          />
          {errors.city_or_town && (
            <p className='mt-1 text-sm text-error'>{errors.city_or_town}</p>
          )}
        </div>
      </div>

      <div className='grid grid-cols-2 gap-4'>
        <div>
          <label
            htmlFor='estate_or_suburb'
            className='block text-sm font-medium text-ink-muted mb-1'
          >
            Estate or Suburb *
          </label>
          <Input
            id='estate_or_suburb'
            type='text'
            value={form.estate_or_suburb}
            onChange={handleEstateOrSuburbChange}
          />
          {errors.estate_or_suburb && (
            <p className='mt-1 text-sm text-error'>{errors.estate_or_suburb}</p>
          )}
        </div>
        <div>
          <label
            htmlFor='road_or_street'
            className='block text-sm font-medium text-ink-muted mb-1'
          >
            Road or Street
          </label>
          <Input
            id='road_or_street'
            type='text'
            value={form.road_or_street ?? ""}
            onChange={handleRoadOrStreetChange}
          />
        </div>
      </div>

      <div className='grid grid-cols-2 gap-4'>
        <div>
          <label
            htmlFor='building_name'
            className='block text-sm font-medium text-ink-muted mb-1'
          >
            Building Name *
          </label>
          <Input
            id='building_name'
            type='text'
            value={form.building_name}
            onChange={handleBuildingNameChange}
          />
          {errors.building_name && (
            <p className='mt-1 text-sm text-error'>{errors.building_name}</p>
          )}
        </div>
        <div>
          <label
            htmlFor='house_or_office_number'
            className='block text-sm font-medium text-ink-muted mb-1'
          >
            House or Office Number *
          </label>
          <Input
            id='house_or_office_number'
            type='text'
            value={form.house_or_office_number}
            onChange={handleHouseOrOfficeNumberChange}
          />
          {errors.house_or_office_number && (
            <p className='mt-1 text-sm text-error'>
              {errors.house_or_office_number}
            </p>
          )}
        </div>
      </div>

      <div className='grid grid-cols-2 gap-4'>
        <div>
          <label
            htmlFor='landmark'
            className='block text-sm font-medium text-ink-muted mb-1'
          >
            Nearest Landmark *
          </label>
          <Input
            id='landmark'
            type='text'
            value={form.landmark}
            onChange={handleLandmarkChange}
          />
          {errors.landmark && (
            <p className='mt-1 text-sm text-error'>{errors.landmark}</p>
          )}
        </div>
        <div>
          <label
            htmlFor='alternative_phone'
            className='block text-sm font-medium text-ink-muted mb-1'
          >
            Alternative Phone
          </label>
          <Input
            id='alternative_phone'
            type='tel'
            placeholder='07XXXXXXXX'
            value={form.alternative_phone ?? ""}
            onChange={handleAlternativePhoneChange}
          />
          {errors.alternative_phone && (
            <p className='mt-1 text-sm text-error'>
              {errors.alternative_phone}
            </p>
          )}
        </div>
      </div>

      <Button type='submit' variant='checkout' className='w-full'>
        Continue to Payment
      </Button>
    </form>
  )
}
