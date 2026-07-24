import { DeliveryConfirmationEmail } from "@/emails/DeliveryConfirmationEmail"
import { OrderCancelledEmail } from "@/emails/OrderCancelledEmail"
import { PaymentConfirmationEmail } from "@/emails/PaymentConfirmationEmail"
import { RefundConfirmationEmail } from "@/emails/RefundConfirmationEmail"
import { ShippingUpdateEmail } from "@/emails/ShippingUpdateEmail"
import { WelcomeEmail } from "@/emails/WelcomeEmail"
import { isEmailConfigured, resend } from "@lib/email/client"
import React from "react"

export type PaymentAccountAction = {
  url: string
  label: string
  description: string
}

export type PaymentConfirmationData = {
  userName: string
  orderNumber: string
  items: { name: string; quantity: number; total: number }[]
  subtotal: number
  shipping: number
  total: number
  amountPaid: number
  balanceDue?: number | undefined
  isPreorder?: boolean | undefined
  paymentMethod: string
  receiptNumber: string
  accountAction?: PaymentAccountAction | undefined
}

export type ShippingUpdateData = {
  userName: string
  orderId: string
  trackingInfo?: string
  carrier?: string
}

export type DeliveryConfirmationData = {
  userName: string
  orderId: string
}

export type OrderCancelledData = {
  userName: string
  orderId: string
  reason?: string
}

export type RefundConfirmationData = {
  userName: string
  orderId: string
}

import { config } from "@/config"

export const RESEND_SENDER_EMAIL = config.resendSenderEmail

/**
 * Shared internal utility to dispatch emails via Resend.
 */
async function sendProjectEmail({
  to,
  subject,
  react,
}: {
  to: string
  subject: string
  react: React.ReactElement
}): Promise<void> {
  try {
    if (!isEmailConfigured()) {
      console.warn(`Email not configured. Skipping email: "${subject}"`)
      return
    }

    if (!RESEND_SENDER_EMAIL) {
      console.warn(
        `RESEND_SENDER_EMAIL is not set. Skipping email: "${subject}"`,
      )
      return
    }

    const { error } = await resend.emails.send({
      from: `${config.siteName} <${RESEND_SENDER_EMAIL}>`,
      to,
      subject,
      react,
    })

    if (error) {
      console.error(`Resend API Error (${subject}):`, error)
    }
  } catch (err) {
    console.error(`Failed to dispatch email (${subject}):`, err)
  }
}

/**
 * Sends a welcome email to new users.
 */
export async function sendWelcomeEmail(
  email: string,
  userName: string,
): Promise<void> {
  await sendProjectEmail({
    to: email,
    subject: "Welcome to Pedie",
    react: React.createElement(WelcomeEmail, { userName }),
  })
}

/**
 * Sends the consolidated payment receipt — the single email a buyer receives
 * for a purchase: order items, totals, and payment/deposit details in one.
 */
export async function sendPaymentConfirmation(
  email: string,
  data: PaymentConfirmationData,
): Promise<void> {
  const subject = data.isPreorder
    ? `Preorder deposit received — order #${data.orderNumber}`
    : `Payment received — order #${data.orderNumber}`

  await sendProjectEmail({
    to: email,
    subject,
    react: React.createElement(PaymentConfirmationEmail, {
      userName: data.userName,
      orderNumber: data.orderNumber,
      items: data.items,
      subtotal: data.subtotal,
      shipping: data.shipping,
      total: data.total,
      amountPaid: data.amountPaid,
      balanceDue: data.balanceDue,
      isPreorder: data.isPreorder,
      paymentMethod: data.paymentMethod,
      receiptNumber: data.receiptNumber,
      ...(data.accountAction ? { accountAction: data.accountAction } : {}),
    }),
  })
}

/**
 * Sends shipping transit update email.
 */
export async function sendShippingUpdate(
  email: string,
  data: ShippingUpdateData,
): Promise<void> {
  const subject = data.trackingInfo
    ? `Your order ${data.orderId} has shipped — ${data.trackingInfo}`
    : `Your order ${data.orderId} has shipped`

  await sendProjectEmail({
    to: email,
    subject,
    react: React.createElement(ShippingUpdateEmail, {
      userName: data.userName,
      orderId: data.orderId,
      ...(data.trackingInfo ? { trackingInfo: data.trackingInfo } : {}),
      ...(data.carrier ? { carrier: data.carrier } : {}),
    }),
  })
}

/**
 * Sends delivery confirmation email.
 */
export async function sendDeliveryConfirmation(
  email: string,
  data: DeliveryConfirmationData,
): Promise<void> {
  await sendProjectEmail({
    to: email,
    subject: `Order ${data.orderId} — Delivered`,
    react: React.createElement(DeliveryConfirmationEmail, {
      userName: data.userName,
      orderId: data.orderId,
    }),
  })
}

/**
 * Sends order cancellation email.
 */
export async function sendOrderCancelled(
  email: string,
  data: OrderCancelledData,
): Promise<void> {
  await sendProjectEmail({
    to: email,
    subject: `Order ${data.orderId} — Cancelled`,
    react: React.createElement(OrderCancelledEmail, {
      userName: data.userName,
      orderId: data.orderId,
      ...(data.reason ? { reason: data.reason } : {}),
    }),
  })
}

/**
 * Sends refund processed email.
 */
export async function sendRefundConfirmation(
  email: string,
  data: RefundConfirmationData,
): Promise<void> {
  await sendProjectEmail({
    to: email,
    subject: `Order ${data.orderId} — Refunded`,
    react: React.createElement(RefundConfirmationEmail, {
      userName: data.userName,
      orderId: data.orderId,
    }),
  })
}
