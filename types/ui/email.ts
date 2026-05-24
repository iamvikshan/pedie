export interface OrderConfirmationData {
  orderId: string
  customerName: string
  items: Array<{
    name: string
    quantity: number
    price: number
    image?: string
  }>
  total: number
  paymentMethod: string
}

export interface PaymentConfirmationData {
  orderId: string
  customerName: string
  amount: number
  paymentMethod: string
  transactionId?: string
}

export interface ShippingUpdateData {
  orderId: string
  customerName: string
  trackingNumber: string
  carrier: string
}

export interface DeliveryConfirmationData {
  orderId: string
  customerName: string
}

export interface OrderCancelledData {
  orderId: string
  customerName: string
  reason?: string
}

export interface EmailTemplate {
  subject: string
  html: string
  text: string
}
