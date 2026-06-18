import type { PaymentMethod, ShippingAddress } from "../crm"

export type ShippingFormProps = {
  onSubmit: (data: ShippingAddress) => void
  initialData?: Partial<ShippingAddress> | undefined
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
  selected: PaymentMethod
  onSelect: (method: PaymentMethod) => void
}
