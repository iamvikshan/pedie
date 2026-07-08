import { z } from "zod"
import { publicPostalAddressesRowSchema } from "../supazod"

export const publicPaymentMethodSchema = z.enum(["mpesa", "paypal"])

export type ShippingFormProps = {
  onSubmit: (data: z.infer<typeof publicPostalAddressesRowSchema>) => void
  initialData?:
    | Partial<z.infer<typeof publicPostalAddressesRowSchema>>
    | undefined
}

export type CheckoutStepsProps = {
  currentStep: "shipping" | "payment" | "confirmation"
}

export type MpesaPaymentProps = {
  amount: number
  orderId: string
  phone?: string
  onSuccess: (receipt: string) => void
  onError: (message: string) => void
}

export type MpesaPaymentStatus =
  | "idle"
  | "sending"
  | "polling"
  | "success"
  | "failed"

export type PaypalPaymentProps = {
  orderId: string
  onSuccess: (paypalOrderId: string) => void
  onError: (message: string) => void
}

export type PaypalPaymentStatus =
  | "idle"
  | "creating"
  | "redirecting"
  | "success"
  | "failed"

export type PaymentSelectorProps = {
  selected: z.infer<typeof publicPaymentMethodSchema>
  onSelect: (method: z.infer<typeof publicPaymentMethodSchema>) => void
}
