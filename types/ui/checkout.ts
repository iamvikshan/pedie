export type PaymentMethod = 'mpesa' | 'paypal'

export type ShippingData = {
  fullName: string
  phone: string
  address: string
  city: string
  county: string
  postalCode: string
  notes?: string
}

export type ShippingFormProps = {
  onSubmit: (data: ShippingData) => void
  initialData?: Partial<ShippingData>
}

export type CheckoutStepsProps = {
  currentStep: 'shipping' | 'payment' | 'confirmation'
}

export type MpesaPaymentProps = {
  amount: number
  orderId: string
  phone?: string
  onSuccess: (receipt: string) => void
  onError: (message: string) => void
}

export type MpesaPaymentStatus =
  | 'idle'
  | 'sending'
  | 'polling'
  | 'success'
  | 'failed'

export type PaypalPaymentProps = {
  orderId: string
  onSuccess: (paypalOrderId: string) => void
  onError: (message: string) => void
}

export type PaypalPaymentStatus =
  | 'idle'
  | 'creating'
  | 'redirecting'
  | 'success'
  | 'failed'
export type PaymentSelectorProps = {
  selected: PaymentMethod
  onSelect: (method: PaymentMethod) => void
}
