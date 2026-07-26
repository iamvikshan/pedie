"use client"

import { useState, useEffect, useCallback } from "react"
import { Input } from "@/components/ui/inputs/field"
import { Dropdown } from "@/components/ui/inputs/banned-dropdown"
import { KENYA_COUNTY_OPTIONS } from "@/config/counties"
import { Button } from "@/components/ui/banned-button"
import { Alert } from "@/components/ui/alert"
import { updateDraftContact, updateDraftShipping } from "@/lib/actions/orders"
import type { CheckoutPrefillData } from "@/lib/data/orders"
import {
  contactSchema,
  postalAddressSchema,
  type PostalAddress,
} from "@/schemas/checkout"
import { TbLoader2 } from "react-icons/tb"

type ContactFormProps = {
  orderId: string
  defaultEmail: string | null
  defaultPhone: string | null
  prefillData: CheckoutPrefillData | null
  onSuccess?: () => void
}

export function ContactForm({
  orderId,
  defaultEmail,
  defaultPhone,
  prefillData,
  onSuccess,
}: ContactFormProps) {
  const [email, setEmail] = useState("")
  const [phone, setPhone] = useState("")
  const [emailError, setEmailError] = useState<string | null>(null)
  const [phoneError, setPhoneError] = useState<string | null>(null)
  const [isSaving, setIsSaving] = useState(false)
  const [saveStatus, setSaveStatus] = useState<
    "idle" | "saving" | "success" | "error"
  >("idle")
  const [errorMessage, setErrorMessage] = useState<string | null>(null)

  useEffect(() => {
    setEmail(defaultEmail ?? prefillData?.profile?.email ?? "")
    setPhone(defaultPhone ?? prefillData?.profile?.phone ?? "")
  }, [defaultEmail, defaultPhone, prefillData])

  const validateEmail = useCallback((val: string) => {
    if (!val) {
      setEmailError("Email address is required")
      return false
    }
    const res = contactSchema.shape.contact_email.safeParse(val)
    if (!res.success) {
      setEmailError(res.error.issues[0]?.message ?? "Invalid email address")
      return false
    }
    setEmailError(null)
    return true
  }, [])

  const validatePhone = useCallback((val: string) => {
    if (!val) {
      setPhoneError("Phone number is required")
      return false
    }
    const res = contactSchema.shape.contact_phone.safeParse(val)
    if (!res.success) {
      setPhoneError(
        res.error.issues[0]?.message ?? "Invalid Kenyan phone format",
      )
      return false
    }
    setPhoneError(null)
    return true
  }, [])

  const saveContact = useCallback(
    async (currentEmail: string, currentPhone: string) => {
      const isEmailValid =
        contactSchema.shape.contact_email.safeParse(currentEmail).success
      const isPhoneValid =
        contactSchema.shape.contact_phone.safeParse(currentPhone).success
      if (!isEmailValid || !isPhoneValid) return

      setSaveStatus("saving")
      setErrorMessage(null)
      try {
        const res = await updateDraftContact(
          orderId,
          currentEmail,
          currentPhone,
        )
        if (res.success) {
          setSaveStatus("success")
        } else {
          setSaveStatus("error")
          setErrorMessage(res.error)
        }
      } catch {
        setSaveStatus("error")
        setErrorMessage("An unexpected error occurred while saving.")
      }
    },
    [orderId],
  )

  const handleBlurEmail = useCallback(() => {
    if (!validateEmail(email)) return
    void saveContact(email, phone)
  }, [email, phone, validateEmail, saveContact])

  const handleBlurPhone = useCallback(() => {
    if (!validatePhone(phone)) return
    void saveContact(email, phone)
  }, [email, phone, validatePhone, saveContact])

  const handleChangeEmail = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      const val = e.target.value
      setEmail(val)
      if (emailError) validateEmail(val)
    },
    [emailError, validateEmail],
  )

  const handleChangePhone = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      const val = e.target.value
      setPhone(val)
      if (phoneError) validatePhone(val)
    },
    [phoneError, validatePhone],
  )

  const handleSubmit = useCallback(
    async (e: React.SyntheticEvent) => {
      e.preventDefault()
      const isEmailValid = validateEmail(email)
      const isPhoneValid = validatePhone(phone)
      if (!isEmailValid || !isPhoneValid) return

      setIsSaving(true)
      setErrorMessage(null)
      try {
        const res = await updateDraftContact(orderId, email, phone)
        if (res.success) {
          onSuccess?.()
        } else {
          setErrorMessage(res.error)
        }
      } catch {
        setErrorMessage("Failed to save contact information. Please try again.")
      } finally {
        setIsSaving(false)
      }
    },
    [orderId, email, phone, validateEmail, validatePhone, onSuccess],
  )

  const handleSubmitEvent = useCallback(
    (e: React.SyntheticEvent) => {
      void handleSubmit(e)
    },
    [handleSubmit],
  )

  return (
    <form onSubmit={handleSubmitEvent} className='space-y-4'>
      {errorMessage && (
        <Alert variant='error' className='py-2.5 px-4 rounded-2xl'>
          {errorMessage}
        </Alert>
      )}

      <div className='grid grid-cols-1 gap-4 md:grid-cols-2'>
        <div>
          <label
            htmlFor='contact_email'
            className='block text-sm font-medium text-ink mb-1'
          >
            Email Address
            <span className='text-error font-medium ml-0.5' aria-hidden='true'>
              *
            </span>
          </label>
          <Input
            id='contact_email'
            type='email'
            value={email}
            onChange={handleChangeEmail}
            onBlur={handleBlurEmail}
            placeholder='name@domain.com'
            size='lg'
            required
          />
          {emailError && (
            <p className='text-xs text-error mt-1'>{emailError}</p>
          )}
        </div>

        <div>
          <label
            htmlFor='contact_phone'
            className='block text-sm font-medium text-ink mb-1'
          >
            Contact Phone Number
            <span className='text-error font-medium ml-0.5' aria-hidden='true'>
              *
            </span>
          </label>
          <Input
            id='contact_phone'
            type='tel'
            value={phone}
            onChange={handleChangePhone}
            onBlur={handleBlurPhone}
            placeholder='2547XXXXXXXX'
            size='lg'
            required
          />
          {phoneError && (
            <p className='text-xs text-error mt-1'>{phoneError}</p>
          )}
        </div>
      </div>

      <div className='flex items-center justify-between pt-2'>
        <span className='text-xs text-ink-muted'>
          {saveStatus === "saving" && "Saving contact details..."}
          {saveStatus === "success" && "Contact details saved"}
          {saveStatus === "error" && "Failed to auto-save"}
        </span>
        <Button
          type='submit'
          disabled={isSaving}
          variant='checkout'
          size='md'
          className='rounded-2xl px-6 font-semibold'
        >
          {isSaving ? (
            <span className='flex items-center gap-2'>
              <TbLoader2 className='animate-spin h-4 w-4' />
              Saving...
            </span>
          ) : (
            "Continue to Delivery"
          )}
        </Button>
      </div>
    </form>
  )
}

type ShippingFormProps = {
  orderId: string
  defaultAddress: unknown
  defaultPhone: string | null
  prefillData: CheckoutPrefillData | null
  onSuccess?: () => void
}

import type { z } from "zod"

function getTypedAddressValues(
  typedAddress: z.infer<ReturnType<typeof postalAddressSchema.partial>>,
) {
  return {
    recipient_name: typedAddress.recipient_name ?? "",
    recipient_phone: typedAddress.recipient_phone ?? "",
    road_or_street: typedAddress.road_or_street ?? "",
    city_or_town: typedAddress.city_or_town ?? "",
    county: typedAddress.county ?? "",
    landmark: typedAddress.landmark ?? "",
  }
}

function getPrefillDataValues(
  prefillData: CheckoutPrefillData | null,
  defaultPhone: string | null,
) {
  if (!prefillData) {
    return {
      recipient_name: "",
      recipient_phone: defaultPhone ?? "",
      road_or_street: "",
      city_or_town: "",
      county: "",
      landmark: "",
    }
  }

  const profile = prefillData.profile
  const first = profile ? profile.first_name : ""
  const last = profile ? profile.last_name : ""
  const profileName = `${first} ${last}`.trim()
  const defAddr = prefillData.defaultAddress

  if (!defAddr) {
    return {
      recipient_name: profileName,
      recipient_phone: defaultPhone ?? (profile ? profile.phone : ""),
      road_or_street: "",
      city_or_town: "",
      county: "",
      landmark: "",
    }
  }

  return {
    recipient_name: defAddr.recipient_name,
    recipient_phone: defAddr.recipient_phone,
    road_or_street: defAddr.road_or_street,
    city_or_town: defAddr.city_or_town,
    county: defAddr.county,
    landmark: defAddr.landmark,
  }
}

export function ShippingForm({
  orderId,
  defaultAddress,
  defaultPhone,
  prefillData,
  onSuccess,
}: ShippingFormProps) {
  const [recipient_name, setRecipientName] = useState("")
  const [recipient_phone, setRecipientPhone] = useState("")
  const [road_or_street, setStreetAddress] = useState("")
  const [city_or_town, setAddressLocality] = useState("")
  const [county, setAddressRegion] = useState("")
  const [landmark, setLandmark] = useState("")

  const [errors, setErrors] = useState<Record<string, string>>({})
  const [isSaving, setIsSaving] = useState(false)
  const [saveStatus, setSaveStatus] = useState<
    "idle" | "saving" | "success" | "error"
  >("idle")
  const [errorMessage, setErrorMessage] = useState<string | null>(null)

  const parsedAddress = postalAddressSchema.partial().safeParse(defaultAddress)
  const typedAddress = parsedAddress.success ? parsedAddress.data : null

  useEffect(() => {
    if (typedAddress) {
      const vals = getTypedAddressValues(typedAddress)
      setRecipientName(vals.recipient_name)
      setRecipientPhone(vals.recipient_phone)
      setStreetAddress(vals.road_or_street)
      setAddressLocality(vals.city_or_town)
      setAddressRegion(vals.county)
      setLandmark(vals.landmark)
    } else {
      const vals = getPrefillDataValues(prefillData, defaultPhone)
      setRecipientName(vals.recipient_name)
      setRecipientPhone(vals.recipient_phone)
      setStreetAddress(vals.road_or_street)
      setAddressLocality(vals.city_or_town)
      setAddressRegion(vals.county)
      setLandmark(vals.landmark)
    }
  }, [typedAddress, prefillData, defaultPhone])

  const getPayload = useCallback(
    (): PostalAddress => ({
      "@type": "PostalAddress" as const,
      recipient_name: recipient_name.trim(),
      recipient_phone: recipient_phone.trim(),
      road_or_street: road_or_street.trim(),
      city_or_town: city_or_town.trim(),
      county: county.trim(),
      address_country: "KE" as const,
      landmark: landmark.trim(),
    }),
    [
      recipient_name,
      recipient_phone,
      road_or_street,
      city_or_town,
      county,
      landmark,
    ],
  )

  const validateField = useCallback(
    (field: keyof PostalAddress, val: string) => {
      const payload = { ...getPayload(), [field]: val.trim() }
      const res = postalAddressSchema.safeParse(payload)
      if (res.success) {
        setErrors(prev => {
          const next = { ...prev }
          delete next[field]
          return next
        })
        return true
      } else {
        const issue = res.error.issues.find(i => i.path.includes(field))
        if (issue) {
          setErrors(prev => ({ ...prev, [field]: issue.message }))
          return false
        } else {
          setErrors(prev => {
            const next = { ...prev }
            delete next[field]
            return next
          })
          return true
        }
      }
    },
    [getPayload],
  )

  const autoSave = useCallback(async () => {
    const payload = getPayload()
    const res = postalAddressSchema.safeParse(payload)
    if (!res.success) return

    setSaveStatus("saving")
    try {
      const updateRes = await updateDraftShipping(orderId, payload)
      if (updateRes.success) {
        setSaveStatus("success")
      } else {
        setSaveStatus("error")
      }
    } catch {
      setSaveStatus("error")
    }
  }, [orderId, getPayload])

  const handleBlurRecipientName = useCallback(() => {
    validateField("recipient_name", recipient_name)
    void autoSave()
  }, [recipient_name, validateField, autoSave])

  const handleBlurRecipientPhone = useCallback(() => {
    validateField("recipient_phone", recipient_phone)
    void autoSave()
  }, [recipient_phone, validateField, autoSave])

  const handleBlurStreetAddress = useCallback(() => {
    validateField("road_or_street", road_or_street)
    void autoSave()
  }, [road_or_street, validateField, autoSave])

  const handleBlurLandmark = useCallback(() => {
    validateField("landmark", landmark)
    void autoSave()
  }, [landmark, validateField, autoSave])

  const handleBlurAddressLocality = useCallback(() => {
    validateField("city_or_town", city_or_town)
    void autoSave()
  }, [city_or_town, validateField, autoSave])

  const handleChangeRecipientName = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      const val = e.target.value
      setRecipientName(val)
      if (errors.recipient_name) {
        validateField("recipient_name", val)
      }
    },
    [errors.recipient_name, validateField],
  )

  const handleChangeRecipientPhone = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      const val = e.target.value
      setRecipientPhone(val)
      if (errors.recipient_phone) {
        validateField("recipient_phone", val)
      }
    },
    [errors.recipient_phone, validateField],
  )

  const handleChangeStreetAddress = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      const val = e.target.value
      setStreetAddress(val)
      if (errors.road_or_street) {
        validateField("road_or_street", val)
      }
    },
    [errors.road_or_street, validateField],
  )

  const handleChangeLandmark = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      const val = e.target.value
      setLandmark(val)
      if (errors.landmark) {
        validateField("landmark", val)
      }
    },
    [errors.landmark, validateField],
  )

  const handleChangeAddressLocality = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      const val = e.target.value
      setAddressLocality(val)
      if (errors.city_or_town) {
        validateField("city_or_town", val)
      }
    },
    [errors.city_or_town, validateField],
  )

  const handleSelectCounty = useCallback(
    (val: string) => {
      setAddressRegion(val)
      validateField("county", val)
    },
    [validateField],
  )

  const handleSubmit = useCallback(
    async (e: React.SyntheticEvent) => {
      e.preventDefault()
      const payload = getPayload()
      const validation = postalAddressSchema.safeParse(payload)
      if (!validation.success) {
        const newErrors: Record<string, string> = {}
        validation.error.issues.forEach(issue => {
          const path = issue.path[0] as string
          newErrors[path] = issue.message
        })
        setErrors(newErrors)
        return
      }

      setIsSaving(true)
      setErrorMessage(null)
      try {
        const updateRes = await updateDraftShipping(orderId, payload)
        if (updateRes.success) {
          onSuccess?.()
        } else {
          setErrorMessage(updateRes.error)
        }
      } catch {
        setErrorMessage("An unexpected error occurred. Please try again.")
      } finally {
        setIsSaving(false)
      }
    },
    [orderId, getPayload, onSuccess],
  )

  const handleSubmitEvent = useCallback(
    (e: React.SyntheticEvent) => {
      void handleSubmit(e)
    },
    [handleSubmit],
  )

  return (
    <form onSubmit={handleSubmitEvent} className='space-y-4'>
      {errorMessage && (
        <Alert variant='error' className='py-2.5 px-4 rounded-2xl'>
          {errorMessage}
        </Alert>
      )}

      <div className='grid grid-cols-1 gap-4 md:grid-cols-2'>
        <div>
          <label
            htmlFor='recipient_name'
            className='block text-sm font-medium text-ink mb-1'
          >
            Recipient Full Name
            <span className='text-error font-medium ml-0.5' aria-hidden='true'>
              *
            </span>
          </label>
          <Input
            id='recipient_name'
            type='text'
            value={recipient_name}
            onChange={handleChangeRecipientName}
            onBlur={handleBlurRecipientName}
            placeholder='Jane Doe'
            size='lg'
            required
          />
          {errors.recipient_name && (
            <p className='text-xs text-error mt-1'>{errors.recipient_name}</p>
          )}
        </div>

        <div>
          <label
            htmlFor='recipient_phone'
            className='block text-sm font-medium text-ink mb-1'
          >
            Recipient Phone Number
            <span className='text-error font-medium ml-0.5' aria-hidden='true'>
              *
            </span>
          </label>
          <Input
            id='recipient_phone'
            type='tel'
            value={recipient_phone}
            onChange={handleChangeRecipientPhone}
            onBlur={handleBlurRecipientPhone}
            placeholder='+2547XXXXXXXX'
            size='lg'
            required
          />
          {errors.recipient_phone && (
            <p className='text-xs text-error mt-1'>{errors.recipient_phone}</p>
          )}
        </div>
      </div>

      <div className='grid grid-cols-1 gap-4 md:grid-cols-2'>
        <div>
          <label
            htmlFor='road_or_street'
            className='block text-sm font-medium text-ink mb-1'
          >
            Street Address / Road
            <span className='text-error font-medium ml-0.5' aria-hidden='true'>
              *
            </span>
          </label>
          <Input
            id='road_or_street'
            type='text'
            value={road_or_street}
            onChange={handleChangeStreetAddress}
            onBlur={handleBlurStreetAddress}
            placeholder='e.g. Kenyatta Avenue'
            size='lg'
            required
          />
          {errors.road_or_street && (
            <p className='text-xs text-error mt-1'>{errors.road_or_street}</p>
          )}
        </div>

        <div>
          <label
            htmlFor='landmark'
            className='block text-sm font-medium text-ink mb-1'
          >
            Delivery Landmark
            <span className='text-error font-medium ml-0.5' aria-hidden='true'>
              *
            </span>
          </label>
          <Input
            id='landmark'
            type='text'
            value={landmark}
            onChange={handleChangeLandmark}
            onBlur={handleBlurLandmark}
            placeholder='e.g. Next to Naivas Supermarket'
            size='lg'
            required
          />
          {errors.landmark && (
            <p className='text-xs text-error mt-1'>{errors.landmark}</p>
          )}
        </div>
      </div>

      <div className='grid grid-cols-1 gap-4 md:grid-cols-2'>
        <div>
          <label
            htmlFor='city_or_town'
            className='block text-sm font-medium text-ink mb-1'
          >
            City or Town
            <span className='text-error font-medium ml-0.5' aria-hidden='true'>
              *
            </span>
          </label>
          <Input
            id='city_or_town'
            type='text'
            value={city_or_town}
            onChange={handleChangeAddressLocality}
            onBlur={handleBlurAddressLocality}
            placeholder='e.g. Nairobi'
            size='lg'
            required
          />
          {errors.city_or_town && (
            <p className='text-xs text-error mt-1'>{errors.city_or_town}</p>
          )}
        </div>

        <div>
          <label
            htmlFor='county'
            className='block text-sm font-medium text-ink mb-1'
          >
            County
            <span className='text-error font-medium ml-0.5' aria-hidden='true'>
              *
            </span>
          </label>
          <Dropdown
            name='county'
            options={KENYA_COUNTY_OPTIONS}
            value={county}
            onChange={handleSelectCounty}
            placeholder='Select your county'
            required
          />
          {errors.county && (
            <p className='text-xs text-error mt-1'>{errors.county}</p>
          )}
        </div>
      </div>

      <div className='flex items-center justify-between pt-2'>
        <span className='text-xs text-ink-muted'>
          {saveStatus === "saving" && "Saving delivery address..."}
          {saveStatus === "success" && "Address saved"}
          {saveStatus === "error" && "Failed to auto-save"}
        </span>
        <Button
          type='submit'
          disabled={isSaving}
          variant='checkout'
          size='md'
          className='rounded-2xl px-6 font-semibold'
        >
          {isSaving ? (
            <span className='flex items-center gap-2'>
              <TbLoader2 className='animate-spin h-4 w-4' />
              Saving...
            </span>
          ) : (
            "Continue to Payment"
          )}
        </Button>
      </div>
    </form>
  )
}
