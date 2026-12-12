"use client"

import { Alert } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { KENYA_COUNTY_OPTIONS } from "@/config/counties"
import { updateDraftShipping } from "@lib/api/orders"
import type { CheckoutPrefillData } from "@/lib/data/orders"
import {
  postalAddressSchema,
  type PartialPostalAddress,
  type PostalAddress,
} from "@/schemas/checkout"
import { useRouter } from "next/navigation"
import { useCallback, useState } from "react"

type ShippingFormProps = {
  orderId: string
  defaultAddress: unknown
  defaultPhone: string | null
  prefillData: CheckoutPrefillData | null
  onSuccess?: () => void
}

function getTypedAddressValues(typedAddress: PartialPostalAddress) {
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
  const router = useRouter()
  // Prefill is resolved ONCE, at mount. This was a useEffect keyed on the
  // result of `safeParse`, which hands back a fresh object on every render, so
  // the effect re-ran on every keystroke and wrote the saved address back over
  // whatever the shopper had typed — an existing delivery address could not be
  // edited at all. The form owns its state after mount, and the delivery step
  // unmounts when the shopper leaves it, so coming back re-resolves the
  // prefill from fresh props.
  const [initialValues] = useState(() => {
    const parsed = postalAddressSchema.partial().safeParse(defaultAddress)
    return parsed.success
      ? getTypedAddressValues(parsed.data)
      : getPrefillDataValues(prefillData, defaultPhone)
  })

  const [recipient_name, setRecipientName] = useState(
    initialValues.recipient_name,
  )
  const [recipient_phone, setRecipientPhone] = useState(
    initialValues.recipient_phone,
  )
  const [road_or_street, setStreetAddress] = useState(
    initialValues.road_or_street,
  )
  const [city_or_town, setAddressLocality] = useState(
    initialValues.city_or_town,
  )
  const [county, setAddressRegion] = useState(initialValues.county)
  const [landmark, setLandmark] = useState(initialValues.landmark)

  const [errors, setErrors] = useState<Record<string, string>>({})
  const [isSaving, setIsSaving] = useState(false)
  const [saveStatus, setSaveStatus] = useState<
    "idle" | "saving" | "success" | "error"
  >("idle")
  const [errorMessage, setErrorMessage] = useState<string | null>(null)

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
        router.refresh()
      } else {
        setSaveStatus("error")
      }
    } catch (error) {
      console.error({
        error,
        context: {
          function: "ShippingForm.autoSave",
          orderId,
          condition: "auto-save error",
        },
      })
      setSaveStatus("error")
    }
  }, [orderId, getPayload, router])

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
    (val: string | null) => {
      if (!val) return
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
          router.refresh()
          onSuccess?.()
        } else {
          setErrorMessage(updateRes.error)
        }
      } catch (error) {
        console.error({
          error,
          context: {
            function: "ShippingForm.handleSubmit",
            orderId,
            condition: "submit error",
          },
        })
        setErrorMessage("An unexpected error occurred. Please try again.")
      } finally {
        setIsSaving(false)
      }
    },
    [orderId, getPayload, onSuccess, router],
  )

  const handleSubmitEvent = useCallback(
    (e: React.SyntheticEvent) => {
      void handleSubmit(e)
    },
    [handleSubmit],
  )

  return (
    <form onSubmit={handleSubmitEvent} className='flex flex-col gap-4'>
      {errorMessage && (
        <Alert variant='error' className='py-2.5 px-4 rounded-2xl'>
          {errorMessage}
        </Alert>
      )}

      <div className='grid grid-cols-1 gap-4 md:grid-cols-2'>
        <div>
          <label
            htmlFor='recipient_name'
            className='block text-sm font-medium text-foreground mb-1'
          >
            Recipient Full Name
            <span
              className='text-destructive font-medium ml-0.5'
              aria-hidden='true'
            >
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
            <p className='text-xs text-destructive mt-1'>
              {errors.recipient_name}
            </p>
          )}
        </div>

        <div>
          <label
            htmlFor='recipient_phone'
            className='block text-sm font-medium text-foreground mb-1'
          >
            Recipient Phone Number
            <span
              className='text-destructive font-medium ml-0.5'
              aria-hidden='true'
            >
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
            <p className='text-xs text-destructive mt-1'>
              {errors.recipient_phone}
            </p>
          )}
        </div>
      </div>

      <div className='grid grid-cols-1 gap-4 md:grid-cols-2'>
        <div>
          <label
            htmlFor='road_or_street'
            className='block text-sm font-medium text-foreground mb-1'
          >
            Street Address / Road
            <span
              className='text-destructive font-medium ml-0.5'
              aria-hidden='true'
            >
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
            <p className='text-xs text-destructive mt-1'>
              {errors.road_or_street}
            </p>
          )}
        </div>

        <div>
          <label
            htmlFor='landmark'
            className='block text-sm font-medium text-foreground mb-1'
          >
            Delivery Landmark
            <span
              className='text-destructive font-medium ml-0.5'
              aria-hidden='true'
            >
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
            <p className='text-xs text-destructive mt-1'>{errors.landmark}</p>
          )}
        </div>
      </div>

      <div className='grid grid-cols-1 gap-4 md:grid-cols-2'>
        <div>
          <label
            htmlFor='city_or_town'
            className='block text-sm font-medium text-foreground mb-1'
          >
            City or Town
            <span
              className='text-destructive font-medium ml-0.5'
              aria-hidden='true'
            >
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
            <p className='text-xs text-destructive mt-1'>
              {errors.city_or_town}
            </p>
          )}
        </div>

        <div>
          <label
            htmlFor='county'
            className='block text-sm font-medium text-foreground mb-1'
          >
            County
            <span
              className='text-destructive font-medium ml-0.5'
              aria-hidden='true'
            >
              *
            </span>
          </label>
          <Select value={county} onValueChange={handleSelectCounty}>
            <SelectTrigger
              id='county'
              className='w-full max-w-full h-11 rounded-xl bg-background border-border'
            >
              <SelectValue placeholder='Select your county' />
            </SelectTrigger>
            <SelectContent className='max-h-60'>
              <SelectGroup>
                {KENYA_COUNTY_OPTIONS.map(opt => (
                  <SelectItem key={opt.value} value={opt.value}>
                    <span className='truncate'>{opt.label}</span>
                  </SelectItem>
                ))}
              </SelectGroup>
            </SelectContent>
          </Select>
          {errors.county && (
            <p className='text-xs text-destructive mt-1'>{errors.county}</p>
          )}
        </div>
      </div>

      <div className='flex items-center justify-between pt-2'>
        <span className='text-xs text-muted-foreground'>
          {saveStatus === "saving" && "Saving delivery address..."}
          {saveStatus === "success" && "Address saved"}
          {saveStatus === "error" && "Failed to auto-save"}
        </span>
        <Button type='submit' loading={isSaving} disabled={isSaving} size='lg'>
          Continue to Payment
        </Button>
      </div>
    </form>
  )
}
