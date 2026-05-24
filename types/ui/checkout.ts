export type PaymentMethod = 'mpesa' | 'paypal'

export interface ShippingData {
  fullName: string
  phone: string
  address: string
  city: string
  county: string
  postalCode: string
  notes?: string
}

export interface ShippingFormProps {
  onSubmit: (data: ShippingData) => void
  initialData?: Partial<ShippingData>
}

export interface CheckoutStepsProps {
  currentStep: 'shipping' | 'payment' | 'confirmation'
}

export interface MpesaPaymentProps {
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

export interface PaypalPaymentProps {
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
export interface PaymentSelectorProps {
  selected: PaymentMethod
  onSelect: (method: PaymentMethod) => void
}
