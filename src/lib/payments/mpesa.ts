import { config } from "@/config"
import { resolveServerEnvironment } from "@/config/environment"

/** Format phone for Daraja (254XXXXXXXXX) */
export function formatPhoneForDaraja(phone: string): string {
  // Strip leading '+' before removing non-digits so we detect international prefix
  const stripped = phone.startsWith("+") ? phone.slice(1) : phone
  let cleaned = stripped.replace(/[^0-9]/g, "")
  if (cleaned.startsWith("0")) {
    cleaned = "254" + cleaned.slice(1)
  }
  if (!cleaned.startsWith("254")) {
    cleaned = "254" + cleaned
  }
  return cleaned
}

export type MpesaTokenResponse = {
  access_token: string
}

/** Get OAuth access token */
async function getOAuthToken(): Promise<string> {
  const consumerKey = process.env.MPESA_CONSUMER_KEY
  const consumerSecret = process.env.MPESA_CONSUMER_SECRET
  if (!consumerKey || !consumerSecret) {
    throw new Error("M-Pesa consumer key/secret not configured")
  }

  const auth = Buffer.from(`${consumerKey}:${consumerSecret}`).toString(
    "base64",
  )
  const res = await fetch(
    `${config.mpesaApiUrl}/oauth/v1/generate?grant_type=client_credentials`,
    { headers: { Authorization: `Basic ${auth}` } },
  )
  if (!res.ok) throw new Error(`OAuth failed: ${res.status}`)
  const data = (await res.json()) as MpesaTokenResponse
  return data.access_token
}

/** Generate STK Push password */
export function generatePassword(
  shortcode: string,
  passkey: string,
  timestamp: string,
): string {
  return Buffer.from(`${shortcode}${passkey}${timestamp}`).toString("base64")
}

/** Format timestamp for Daraja (YYYYMMDDHHmmss) */
export function getTimestamp(): string {
  const now = new Date()
  const pad = (n: number) => String(n).padStart(2, "0")
  return `${now.getFullYear()}${pad(now.getMonth() + 1)}${pad(now.getDate())}${pad(now.getHours())}${pad(now.getMinutes())}${pad(now.getSeconds())}`
}

export type STKPushRequest = {
  phone: string
  amount: number
  orderId: string
  description?: string
}

export type STKPushResponse = {
  MerchantRequestID: string
  CheckoutRequestID: string
  ResponseCode: string
  ResponseDescription: string
  CustomerMessage: string
}

function resolveMpesaShortcodeAndPasskey(): {
  shortcode: string
  passkey: string
} {
  const isProd =
    resolveServerEnvironment(process.env.VERCEL_ENV, process.env.NODE_ENV) ===
      "production" || process.env.DARAJA_ENV === "production"
  const rawShortcode = process.env.MPESA_SHORTCODE?.trim() ?? ""
  const rawPasskey = process.env.MPESA_PASSKEY?.trim() ?? ""
  if (isProd) {
    if (!rawShortcode || rawShortcode === "174379") {
      throw new Error("MPESA_SHORTCODE must be configured for production")
    }
    if (!rawPasskey) {
      throw new Error("MPESA_PASSKEY must be configured for production")
    }
    return { shortcode: rawShortcode, passkey: rawPasskey }
  }
  return {
    shortcode: rawShortcode || "174379",
    passkey: rawPasskey,
  }
}

/** Initiate STK Push */
export async function initiateSTKPush(
  req: STKPushRequest,
): Promise<STKPushResponse> {
  const token = await getOAuthToken()
  const { shortcode, passkey } = resolveMpesaShortcodeAndPasskey()
  const callbackUrl = process.env.MPESA_CALLBACK_URL
  if (!callbackUrl) {
    throw new Error("MPESA_CALLBACK_URL is required")
  }

  const timestamp = getTimestamp()
  const password = generatePassword(shortcode, passkey, timestamp)
  const phone = formatPhoneForDaraja(req.phone)

  const res = await fetch(
    `${config.mpesaApiUrl}/mpesa/stkpush/v1/processrequest`,
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        BusinessShortCode: shortcode,
        Password: password,
        Timestamp: timestamp,
        TransactionType: "CustomerPayBillOnline",
        Amount: Math.ceil(req.amount),
        PartyA: phone,
        PartyB: shortcode,
        PhoneNumber: phone,
        CallBackURL: callbackUrl,
        AccountReference: req.orderId,
        TransactionDesc: req.description ?? `Pedie Tech Order ${req.orderId}`,
      }),
    },
  )

  if (!res.ok) {
    const error = await res.text()
    throw new Error(`STK Push failed: ${res.status} ${error}`)
  }

  return (await res.json()) as STKPushResponse
}

export type STKCallback = {
  Body: {
    stkCallback: {
      MerchantRequestID: string
      CheckoutRequestID: string
      ResultCode: number
      ResultDesc: string
      CallbackMetadata?: {
        Item: { Name: string; Value?: string | number | null | undefined }[]
      }
    }
  }
}

export type ParsedSTKCallback = {
  success: boolean
  merchantRequestId: string
  checkoutRequestId: string
  resultCode: number
  resultDesc: string
  amount: number | undefined
  mpesaReceiptNumber: string | undefined
  transactionDate: string | undefined
  phoneNumber: string | undefined
}

function parseMpesaCallbackAmount(
  rawAmount: string | number | undefined,
): number | undefined {
  if (typeof rawAmount === "number") {
    return Number.isSafeInteger(rawAmount) && rawAmount >= 0
      ? rawAmount
      : undefined
  }
  if (typeof rawAmount === "string") {
    const trimmed = rawAmount.trim()
    if (!/^\d+(?:\.0+)?$/.test(trimmed)) return undefined
    const parsed = Number(trimmed)
    return Number.isSafeInteger(parsed) && parsed >= 0 ? parsed : undefined
  }
  return undefined
}

/** Parse callback from Safaricom */
export function parseCallback(body: STKCallback): ParsedSTKCallback {
  const cb = body.Body.stkCallback
  const success = cb.ResultCode === 0
  const metadata: Record<string, string | number> = {}

  if (cb.CallbackMetadata?.Item) {
    for (const item of cb.CallbackMetadata.Item) {
      if (typeof item.Value === "string" || typeof item.Value === "number") {
        metadata[item.Name] = item.Value
      }
    }
  }

  const parsedAmount = parseMpesaCallbackAmount(metadata.Amount)

  return {
    success,
    merchantRequestId: cb.MerchantRequestID,
    checkoutRequestId: cb.CheckoutRequestID,
    resultCode: cb.ResultCode,
    resultDesc: cb.ResultDesc,
    amount: parsedAmount,
    mpesaReceiptNumber:
      metadata.MpesaReceiptNumber != null &&
      String(metadata.MpesaReceiptNumber).trim() !== ""
        ? String(metadata.MpesaReceiptNumber).trim()
        : undefined,
    transactionDate:
      metadata.TransactionDate != null
        ? String(metadata.TransactionDate)
        : undefined,
    phoneNumber:
      metadata.PhoneNumber != null ? String(metadata.PhoneNumber) : undefined,
  }
}

export type STKQueryResponse = {
  ResponseCode: string
  ResponseDescription: string
  MerchantRequestID: string
  CheckoutRequestID: string
  ResultCode: string
  ResultDesc: string
}

/** Query STK Push status */
export async function querySTKStatus(
  checkoutRequestId: string,
): Promise<STKQueryResponse> {
  const token = await getOAuthToken()
  const { shortcode, passkey } = resolveMpesaShortcodeAndPasskey()
  const timestamp = getTimestamp()
  const password = generatePassword(shortcode, passkey, timestamp)

  const res = await fetch(`${config.mpesaApiUrl}/mpesa/stkpushquery/v1/query`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      BusinessShortCode: shortcode,
      Password: password,
      Timestamp: timestamp,
      CheckoutRequestID: checkoutRequestId,
    }),
  })

  if (!res.ok) throw new Error(`STK query failed: ${res.status}`)
  return (await res.json()) as STKQueryResponse
}
