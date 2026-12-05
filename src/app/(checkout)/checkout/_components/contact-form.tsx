"use client"

import { Alert } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { updateDraftContact } from "@lib/api/orders"
import type { CheckoutPrefillData } from "@/lib/data/orders"
import { contactSchema } from "@/schemas/checkout"
import { useRouter } from "next/navigation"
import { useCallback, useEffect, useState } from "react"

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
  const router = useRouter()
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

  const autoSave = useCallback(async () => {
    const emailResult = contactSchema.shape.contact_email.safeParse(email)
    const phoneResult = contactSchema.shape.contact_phone.safeParse(phone)
    if (!emailResult.success || !phoneResult.success) return

    // Use the PARSED phone, not the raw input. The schema preprocesses
    // "0712 345 678" / "+254 712 345 678" into the canonical "254712345678"
    // the server action validates against. Without this, a shopper passes
    // client validation and then hits the server's stricter regex.
    const normalizedPhone = phoneResult.data

    setSaveStatus("saving")
    setErrorMessage(null)
    try {
      const res = await updateDraftContact(orderId, email, normalizedPhone)
      if (res.success) {
        setSaveStatus("success")
        router.refresh()
      } else {
        setSaveStatus("error")
        setErrorMessage(res.error)
      }
    } catch (error) {
      console.error({
        error,
        context: {
          function: "ContactForm.autoSave",
          orderId,
          condition: "auto-save error",
        },
      })
      setSaveStatus("error")
      setErrorMessage("An unexpected error occurred while saving.")
    }
  }, [orderId, email, phone, router])

  const handleBlurEmail = useCallback(() => {
    if (!validateEmail(email)) return
    void autoSave()
  }, [email, validateEmail, autoSave])

  const handleBlurPhone = useCallback(() => {
    if (!validatePhone(phone)) return
    void autoSave()
  }, [phone, validatePhone, autoSave])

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
      const emailOk = validateEmail(email)
      const phoneOk = validatePhone(phone)
      if (!emailOk || !phoneOk) return

      // Same normalisation as autoSave — submit the canonical form, not the
      // raw input the shopper typed.
      const phoneResult = contactSchema.shape.contact_phone.safeParse(phone)
      if (!phoneResult.success) return
      const normalizedPhone = phoneResult.data

      setIsSaving(true)
      setErrorMessage(null)
      try {
        const res = await updateDraftContact(orderId, email, normalizedPhone)
        if (res.success) {
          router.refresh()
          onSuccess?.()
        } else {
          setErrorMessage(res.error)
        }
      } catch (error) {
        console.error({
          error,
          context: {
            function: "ContactForm.handleSubmit",
            orderId,
            condition: "submit error",
          },
        })
        setErrorMessage("Failed to save contact information. Please try again.")
      } finally {
        setIsSaving(false)
      }
    },
    [orderId, email, phone, validateEmail, validatePhone, onSuccess, router],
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
            htmlFor='contact_email'
            className='block text-sm font-medium text-foreground mb-1'
          >
            Email Address
            <span
              className='text-destructive font-medium ml-0.5'
              aria-hidden='true'
            >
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
            <p className='text-xs text-destructive mt-1'>{emailError}</p>
          )}
        </div>

        <div>
          <label
            htmlFor='contact_phone'
            className='block text-sm font-medium text-foreground mb-1'
          >
            Contact Phone Number
            <span
              className='text-destructive font-medium ml-0.5'
              aria-hidden='true'
            >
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
            <p className='text-xs text-destructive mt-1'>{phoneError}</p>
          )}
        </div>
      </div>

      <div className='flex items-center justify-between pt-2'>
        <span className='text-xs text-muted-foreground'>
          {saveStatus === "saving" && "Saving contact details..."}
          {saveStatus === "success" && "Contact details saved"}
          {saveStatus === "error" && "Failed to auto-save"}
        </span>
        <Button type='submit' loading={isSaving} disabled={isSaving} size='lg'>
          Continue to Delivery
        </Button>
      </div>
    </form>
  )
}
