export type PaymentConfirmationData = {
  orderId: string
  customerName: string
  amount: number
  paymentMethod: string
  transactionId?: string
}

export type ShippingUpdateData = {
  orderId: string
  customerName: string
  trackingNumber: string
  carrier: string
}

export type DeliveryConfirmationData = {
  orderId: string
  customerName: string
}

export type OrderCancelledData = {
  orderId: string
  customerName: string
  reason?: string
}

export type EmailTemplate = {
  subject: string
  html: string
  text: string
}
