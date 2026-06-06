import { resend, isEmailConfigured } from './client'
import { WelcomeEmail } from '../../emails/WelcomeEmail'
import { OrderConfirmationEmail } from '../../emails/OrderConfirmationEmail'
import { PaymentConfirmationEmail } from '../../emails/PaymentConfirmationEmail'
import { ShippingUpdateEmail } from '../../emails/ShippingUpdateEmail'
import { DeliveryConfirmationEmail } from '../../emails/DeliveryConfirmationEmail'
import { OrderCancelledEmail } from '../../emails/OrderCancelledEmail'
import React from 'react'

export interface OrderConfirmationData {
  userName: string
  orderId: string
  items: Array<{ name: string; price: number }>
  total: number
  depositAmount: number
  paymentMethod: string
}

export interface PaymentConfirmationData {
  userName: string
  orderId: string
  amount: number
  paymentMethod: string
  receiptNumber: string
}

export interface ShippingUpdateData {
  userName: string
  orderId: string
  trackingInfo?: string
  carrier?: string
}

export interface DeliveryConfirmationData {
  userName: string
  orderId: string
}

export interface OrderCancelledData {
  userName: string
  orderId: string
  reason?: string
}

const SENDER_EMAIL = process.env.SENDER_EMAIL

if (!SENDER_EMAIL) {
  console.warn('SENDER_EMAIL is not set. Email functionality will be disabled.')
}

export async function sendWelcomeEmail(
  email: string,
  userName: string
): Promise<void> {
  try {
    if (!isEmailConfigured()) {
      console.warn('Email not configured. Skipping welcome email.')
      return
    }

    const res = await resend.emails.send({
      from: `Pedie Tech <${SENDER_EMAIL}>`,
      to: email,
      subject: 'Access granted. Welcome to Pedie.',
      react: React.createElement(WelcomeEmail, { userName }),
    })

    // Resend returns an object; log error if present
    // (API may throw on network failure)
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const anyRes: any = res
    if (anyRes.error) {
      console.error('Resend API Error (Welcome Email):', anyRes.error)
    }
  } catch (error) {
    console.error('Failed to dispatch welcome email:', error)
  }
}

// Minimal stubs for other email types to preserve compatibility
export async function sendOrderConfirmation(
  email: string,
  data: OrderConfirmationData
): Promise<void> {
  try {
    if (!isEmailConfigured()) return

    const res = await resend.emails.send({
      from: `Pedie Tech <${SENDER_EMAIL}>`,
      to: email,
      subject: `Your Pedie Tech order ${data.orderId} — Receipt`,
      react: React.createElement(OrderConfirmationEmail, {
        userName: data.userName,
        orderId: data.orderId,
        items: data.items,
        total: data.total,
      }),
    })

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const anyRes: any = res
    if (anyRes.error)
      console.error('Resend Error (OrderConfirmation):', anyRes.error)
  } catch (err) {
    console.error('Failed to send order confirmation:', err)
  }
}

export async function sendPaymentConfirmation(
  email: string,
  data: PaymentConfirmationData
): Promise<void> {
  try {
    if (!isEmailConfigured()) return

    const res = await resend.emails.send({
      from: `Pedie Tech <${SENDER_EMAIL}>`,
      to: email,
      subject: `Payment received — Order ${data.orderId}`,
      react: React.createElement(PaymentConfirmationEmail, {
        userName: data.userName,
        orderId: data.orderId,
        amount: data.amount,
        paymentMethod: data.paymentMethod,
        receiptNumber: data.receiptNumber,
      }),
    })

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const anyRes: any = res
    if (anyRes.error)
      console.error('Resend Error (PaymentConfirmation):', anyRes.error)
  } catch (err) {
    console.error('Failed to send payment confirmation:', err)
  }
}

export async function sendShippingUpdate(
  email: string,
  data: ShippingUpdateData
): Promise<void> {
  try {
    if (!isEmailConfigured()) return

    const res = await resend.emails.send({
      from: `Pedie Tech <${SENDER_EMAIL}>`,
      to: email,
      subject: data.trackingInfo
        ? `Your order ${data.orderId} has shipped — ${data.trackingInfo}`
        : `Your order ${data.orderId} has shipped`,
      react: React.createElement(ShippingUpdateEmail, {
        userName: data.userName,
        orderId: data.orderId,
        trackingInfo: data.trackingInfo,
        carrier: data.carrier,
      }),
    })

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const anyRes: any = res
    if (anyRes.error)
      console.error('Resend Error (ShippingUpdate):', anyRes.error)
  } catch (err) {
    console.error('Failed to send shipping update:', err)
  }
}

export async function sendDeliveryConfirmation(
  email: string,
  data: DeliveryConfirmationData
): Promise<void> {
  try {
    if (!isEmailConfigured()) return

    const res = await resend.emails.send({
      from: `Pedie Tech <${SENDER_EMAIL}>`,
      to: email,
      subject: `Order ${data.orderId} — Delivered`,
      react: React.createElement(DeliveryConfirmationEmail, {
        userName: data.userName,
        orderId: data.orderId,
      }),
    })

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const anyRes: any = res
    if (anyRes.error)
      console.error('Resend Error (DeliveryConfirmation):', anyRes.error)
  } catch (err) {
    console.error('Failed to send delivery confirmation:', err)
  }
}

export async function sendOrderCancelled(
  email: string,
  data: OrderCancelledData
): Promise<void> {
  try {
    if (!isEmailConfigured()) return

    const res = await resend.emails.send({
      from: `Pedie Tech <${SENDER_EMAIL}>`,
      to: email,
      subject: `Order ${data.orderId} — Cancelled`,
      react: React.createElement(OrderCancelledEmail, {
        userName: data.userName,
        orderId: data.orderId,
        reason: data.reason,
      }),
    })

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const anyRes: any = res
    if (anyRes.error)
      console.error('Resend Error (OrderCancelled):', anyRes.error)
  } catch (err) {
    console.error('Failed to send order cancelled email:', err)
  }
}
