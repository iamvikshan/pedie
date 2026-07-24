import { DeliveryConfirmationEmail } from "@/emails/DeliveryConfirmationEmail"
import { OrderCancelledEmail } from "@/emails/OrderCancelledEmail"
import { OrderConfirmationEmail } from "@/emails/OrderConfirmationEmail"
import { PaymentConfirmationEmail } from "@/emails/PaymentConfirmationEmail"
import { RefundConfirmationEmail } from "@/emails/RefundConfirmationEmail"
import { ShippingUpdateEmail } from "@/emails/ShippingUpdateEmail"
import { WelcomeEmail } from "@/emails/WelcomeEmail"
import { isEmailConfigured, resend } from "@lib/email/client"
import React from "react"

export type OrderConfirmationData = {
  userName: string
  orderId: string
  items: { name: string; price: number }[]
  total: number
  depositAmount: number
  paymentMethod: string
}

export type PaymentAccountAction = {
  url: string
  label: string
  description: string
}

export type PaymentConfirmationData = {
  userName: string
  orderId: string
  amount: number
  totalAmount?: number | undefined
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
      from: `Pedie Tech <${RESEND_SENDER_EMAIL}>`,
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
    subject: "Access granted. Welcome to Pedie.",
    react: React.createElement(WelcomeEmail, { userName }),
  })
}

/**
 * Sends an order confirmation email to the buyer.
 */
export async function sendOrderConfirmation(
  email: string,
  data: OrderConfirmationData,
): Promise<void> {
  await sendProjectEmail({
    to: email,
    subject: `Your Pedie Tech order ${data.orderId} — Receipt`,
    react: React.createElement(OrderConfirmationEmail, {
      userName: data.userName,
      orderId: data.orderId,
      items: data.items,
      total: data.total,
    }),
  })
}

/**
 * Sends a payment confirmation email.
 */
export async function sendPaymentConfirmation(
  email: string,
  data: PaymentConfirmationData,
): Promise<void> {
  const subject = data.isPreorder
    ? `Preorder deposit received — Order ${data.orderId}`
    : `Payment received — Order ${data.orderId}`

  await sendProjectEmail({
    to: email,
    subject,
    react: React.createElement(PaymentConfirmationEmail, {
      userName: data.userName,
      orderId: data.orderId,
      amount: data.amount,
      totalAmount: data.totalAmount,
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
