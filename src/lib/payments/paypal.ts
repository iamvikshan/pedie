/**
 * PayPal REST API v2 client (sandbox)
 * Server-side only — uses client secret
 */

import { config, SITE_URL } from "@/config"

const PAYPAL_BASE = config.paypalApiUrl

const PAYPAL_ORDER_ID_PATTERN = /^[A-Za-z0-9_-]+$/
const PAYPAL_TIMEOUT_MS = 10_000

export type PaypalTokenResponse = {
  access_token: string
}

/** Get PayPal OAuth access token */
export async function getPayPalAccessToken(): Promise<string> {
  const clientId = config.paypalClientId
  const clientSecret = process.env.PAYPAL_CLIENT_SECRET

  if (!clientId || !clientSecret) {
    throw new Error("PayPal client ID/secret not configured")
  }

  const auth = Buffer.from(`${clientId}:${clientSecret}`).toString("base64")
  const res = await fetch(`${PAYPAL_BASE}/v1/oauth2/token`, {
    method: "POST",
    headers: {
      Authorization: `Basic ${auth}`,
      "Content-Type": "application/x-www-form-urlencoded",
    },
    body: "grant_type=client_credentials",
    signal: AbortSignal.timeout(PAYPAL_TIMEOUT_MS),
  })

  if (!res.ok) {
    const error = await res.text()
    throw new Error(`PayPal OAuth failed: ${res.status} ${error}`)
  }

  const data = (await res.json()) as PaypalTokenResponse
  return data.access_token
}

export type CreateOrderRequest = {
  attemptId: string
  gatewayAmount: number
  orderId: string
  description?: string
}

export type PayPalOrder = {
  id: string
  status: string
  links: { href: string; rel: string; method: string }[]
}

/** Create a PayPal checkout order */
export async function createPayPalOrder(
  req: CreateOrderRequest,
): Promise<PayPalOrder> {
  const token = await getPayPalAccessToken()
  const amountUsd = req.gatewayAmount.toFixed(2)

  const res = await fetch(`${PAYPAL_BASE}/v2/checkout/orders`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      intent: "CAPTURE",
      purchase_units: [
        {
          reference_id: req.orderId,
          custom_id: req.orderId,
          invoice_id: req.attemptId,
          description: req.description ?? `Pedie Tech Order ${req.orderId}`,
          amount: {
            currency_code: "USD",
            value: amountUsd,
          },
        },
      ],
      payment_source: {
        paypal: {
          experience_context: {
            brand_name: "Pedie Tech",
            landing_page: "NO_PREFERENCE",
            user_action: "PAY_NOW",
            return_url: `${SITE_URL}/api/payments/paypal/capture?order_id=${encodeURIComponent(req.orderId)}`,
            cancel_url: `${SITE_URL}/checkout?cancelled=true`,
          },
        },
      },
    }),
  })

  if (!res.ok) {
    const error = await res.text()
    throw new Error(`PayPal create order failed: ${res.status} ${error}`)
  }

  return (await res.json()) as PayPalOrder
}

export type CaptureResult = {
  id: string
  status: string
  purchase_units: {
    reference_id: string
    invoice_id?: string
    payments: {
      captures: {
        id?: string
        status: string
        amount: { currency_code: string; value: string }
      }[]
    }
  }[]
}

/** Capture a PayPal order after user approval */
export async function capturePayPalPayment(
  paypalOrderId: string,
): Promise<CaptureResult> {
  if (!PAYPAL_ORDER_ID_PATTERN.test(paypalOrderId)) {
    throw new Error("Invalid PayPal order ID format")
  }

  const token = await getPayPalAccessToken()

  const res = await fetch(
    `${PAYPAL_BASE}/v2/checkout/orders/${paypalOrderId}/capture`,
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
        Prefer: "return=representation",
      },
    },
  )

  if (!res.ok) {
    const error = await res.text()
    throw new Error(`PayPal capture failed: ${res.status} ${error}`)
  }

  return (await res.json()) as CaptureResult
}

export type PaypalStatusResponse = {
  id: string
  status: string
}

/** Get the approval URL from a PayPal order (supports both modern payer-action and legacy approve rels) */
export function getApprovalUrl(order: PayPalOrder): string | null {
  const approveLink = order.links.find(
    l => l.rel === "payer-action" || l.rel === "approve",
  )
  return approveLink?.href ?? null
}

/** Verify a PayPal webhook signature via PayPal's verify-webhook-signature API */
export async function verifyPayPalWebhookSignature(
  headers: Headers,
  webhookEvent: unknown,
): Promise<boolean> {
  const webhookId = process.env.PAYPAL_WEBHOOK_ID
  if (!webhookId) {
    console.error("[SECURITY] PAYPAL_WEBHOOK_ID not configured")
    throw new Error("PAYPAL_WEBHOOK_ID not configured")
  }

  const transmissionSig = headers.get("paypal-transmission-sig")
  const transmissionId = headers.get("paypal-transmission-id")
  const transmissionTime = headers.get("paypal-transmission-time")
  const certUrl = headers.get("paypal-cert-url")
  const authAlgo = headers.get("paypal-auth-algo")

  if (
    !transmissionSig ||
    !transmissionId ||
    !transmissionTime ||
    !certUrl ||
    !authAlgo
  ) {
    console.warn("[SECURITY] Missing PayPal webhook signature headers")
    return false
  }

  const token = await getPayPalAccessToken()
  const res = await fetch(
    `${PAYPAL_BASE}/v1/notifications/verify-webhook-signature`,
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        auth_algo: authAlgo,
        cert_url: certUrl,
        transmission_id: transmissionId,
        transmission_sig: transmissionSig,
        transmission_time: transmissionTime,
        webhook_id: webhookId,
        webhook_event: webhookEvent,
      }),
      signal: AbortSignal.timeout(PAYPAL_TIMEOUT_MS),
    },
  )

  if (!res.ok) {
    const error = await res.text()
    console.error("PayPal webhook signature verification failed:", {
      status: res.status,
      error,
    })
    throw new Error(
      `PayPal webhook signature verification failed: ${res.status} ${error}`,
    )
  }

  const data = (await res.json()) as { verification_status?: string }
  if (data.verification_status === "SUCCESS") return true
  if (data.verification_status === "FAILURE") return false
  throw new Error(
    `Unexpected PayPal verification_status: ${String(data.verification_status)}`,
  )
}
