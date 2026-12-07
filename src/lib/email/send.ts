import { config } from "@/config"
import { DeliveryConfirmationEmail } from "@/emails/DeliveryConfirmationEmail"
import { OrderCancelledEmail } from "@/emails/OrderCancelledEmail"
import { PaymentConfirmationEmail } from "@/emails/PaymentConfirmationEmail"
import { RefundConfirmationEmail } from "@/emails/RefundConfirmationEmail"
import { ShippingUpdateEmail } from "@/emails/ShippingUpdateEmail"
import { WelcomeEmail } from "@/emails/WelcomeEmail"
import { isEmailConfigured, resend } from "@lib/email/client"
import { createAdminClient } from "@lib/supabase/admin"
import type { Database } from "@app-types/supabase"
import React from "react"

type NotificationKind = Database["public"]["Enums"]["notification_kind"]

type NotificationLogRow = {
  id: string
  status: string
  resend_count: number
  last_attempt_at: string | null
} | null

type NotificationLogUpdate = PromiseLike<{ error: unknown }> & {
  eq(
    column: "dedupe_key" | "resend_reserved_at",
    value: string,
  ): NotificationLogUpdate
  select(
    columns: "id",
  ): PromiseLike<{ data: { id: string }[] | null; error: unknown }>
}

export type NotificationLogAdminClient = {
  from: (table: "notification_log") => {
    select: (columns: "id, status, resend_count, last_attempt_at") => {
      eq: (
        column: "dedupe_key",
        value: string,
      ) => {
        maybeSingle: () => PromiseLike<{
          data: NotificationLogRow
          error: unknown
        }>
      }
    }
    upsert: (
      values: Database["public"]["Tables"]["notification_log"]["Insert"],
      options?: { onConflict?: string },
    ) => PromiseLike<{ error: unknown }>
    update: (
      values: Database["public"]["Tables"]["notification_log"]["Update"],
    ) => Pick<NotificationLogUpdate, "eq">
  }
}

export type PaymentAccountAction = {
  url: string
  label: string
  description: string
}

export type PaymentConfirmationData = {
  userName: string
  orderId: string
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

/** Extra dispatch controls (resend forces re-delivery past the idempotency skip). */
export type SendOptions = { force?: boolean; reservationToken?: string | null }

export const RESEND_SENDER_EMAIL = config.resendSenderEmail

const MAX_EMAIL_ATTEMPTS = 3

type SendArgs = {
  to: string
  subject: string
  react: React.ReactElement
  kind: NotificationKind
  dedupeKey: string
  orderId?: string | null
  force?: boolean
  reservationToken?: string | null
}

/**
 * Durable dispatch: record the send in notification_log, attempt delivery with
 * bounded retries, and persist the outcome. The unique dedupe_key gives
 * idempotency (a double webhook can't send twice); `force` lets a customer
 * resend re-deliver past a prior success. Failures are logged with structured
 * context and left as a `failed` row — never silently swallowed.
 */
type RetryResult = {
  messageId: string | null
  lastError: string | null
  attemptsUsed: number
}

async function retrySend(
  to: string,
  subject: string,
  react: React.ReactElement,
  idempotencyKey: string,
): Promise<RetryResult> {
  let lastError: string | null = null
  let messageId: string | null = null
  let attemptsUsed = 0
  for (let attempt = 1; attempt <= MAX_EMAIL_ATTEMPTS; attempt++) {
    attemptsUsed = attempt
    const { data, error } = await resend.emails.send(
      {
        from: `${config.siteName} <${RESEND_SENDER_EMAIL}>`,
        to,
        subject,
        react,
      },
      { idempotencyKey },
    )
    if (!error) {
      messageId = data.id
      lastError = null
      break
    }
    lastError = `${error.name}: ${error.message}`
    if (attempt < MAX_EMAIL_ATTEMPTS) {
      await new Promise(resolve => setTimeout(resolve, 300 * attempt))
    }
  }
  return { messageId, lastError, attemptsUsed }
}

async function sendProjectEmail({
  to,
  subject,
  react,
  kind,
  dedupeKey,
  orderId = null,
  force = false,
  reservationToken = null,
}: SendArgs): Promise<void> {
  if (!isEmailConfigured() || !RESEND_SENDER_EMAIL) {
    console.warn(
      `Email not configured. Skipping "${subject}" (dedupe_key=${dedupeKey}).`,
    )
    if (kind === "payment_confirmation")
      throw new Error("Receipt email is not configured")
    return
  }

  const admin = createAdminClient()
  const logAdmin = toNotificationLogAdminClient(admin)
  const { existing, claimed } = await claimPendingSlot(logAdmin, {
    dedupeKey,
    kind,
    orderId,
    to,
    force,
    resendReserved: reservationToken !== null,
    reservationToken,
  })

  // Idempotency / stale reservation: abort before sending.
  if (!claimed || (existing?.status === "sent" && !force)) return

  const idempotencyKey = force ? `${dedupeKey}:${Date.now()}` : dedupeKey
  const { messageId, lastError, attemptsUsed } = await retrySend(
    to,
    subject,
    react,
    idempotencyKey,
  )

  const succeeded = lastError === null
  const finishedAt = new Date().toISOString()
  await recordOutcome(logAdmin, {
    dedupeKey,
    succeeded,
    finishedAt,
    messageId,
    lastError,
    attemptsUsed,
    existing,
    force,
    reservationToken,
  })

  if (!succeeded) {
    console.error("Email dispatch failed after retries", {
      error: lastError,
      context: { subject, kind, dedupeKey, orderId, attempts: attemptsUsed },
    })
    if (kind === "payment_confirmation") throw new Error(lastError)
  }
}

function toNotificationLogAdminClient(
  admin: ReturnType<typeof createAdminClient>,
): NotificationLogAdminClient {
  return {
    from: table => {
      const q = admin.from(table)
      return {
        select: cols => q.select(cols),
        upsert: (values, opts) => q.upsert(values, opts),
        update: values => q.update(values),
      }
    },
  }
}

export async function claimPendingSlot(
  admin: NotificationLogAdminClient,
  args: {
    dedupeKey: string
    kind: NotificationKind
    orderId: string | null
    to: string
    force: boolean
    resendReserved: boolean
    reservationToken?: string | null
  },
): Promise<{ existing: NotificationLogRow; claimed: boolean }> {
  const { data } = await admin
    .from("notification_log")
    .select("id, status, resend_count, last_attempt_at")
    .eq("dedupe_key", args.dedupeKey)
    .maybeSingle()

  if (data?.status === "sent" && !args.force) {
    return { existing: data, claimed: false }
  }

  const claimedAt = new Date().toISOString()
  if (args.reservationToken) {
    const { data: claimedRows, error } = await admin
      .from("notification_log")
      .update({
        status: "pending",
        updated_at: claimedAt,
      })
      .eq("dedupe_key", args.dedupeKey)
      .eq("resend_reserved_at", args.reservationToken)
      .select("id")
    if (error) {
      console.error("Failed to claim email slot", {
        error,
        context: { dedupeKey: args.dedupeKey, kind: args.kind },
      })
      const message =
        error instanceof Error
          ? error.message
          : typeof error === "object" &&
              "message" in error &&
              typeof error.message === "string"
            ? error.message
            : "Unknown database error"
      throw new Error(`Failed to claim email slot: ${message}`)
    }
    if (!claimedRows || claimedRows.length === 0) {
      return { existing: data, claimed: false }
    }
    return { existing: data, claimed: true }
  }
  await admin.from("notification_log").upsert(
    {
      dedupe_key: args.dedupeKey,
      kind: args.kind,
      order_id: args.orderId,
      recipient: args.to,
      status: "pending",
      ...(args.resendReserved ? {} : { last_attempt_at: claimedAt }),
      updated_at: claimedAt,
    },
    { onConflict: "dedupe_key" },
  )

  return { existing: data, claimed: true }
}

export async function recordOutcome(
  admin: NotificationLogAdminClient,
  args: {
    dedupeKey: string
    succeeded: boolean
    finishedAt: string
    messageId: string | null
    lastError: string | null
    attemptsUsed: number
    existing: NotificationLogRow
    force: boolean
    reservationToken: string | null
  },
) {
  const reservationToken = args.reservationToken
  const completeReservation = args.succeeded && reservationToken !== null
  const outcome = admin
    .from("notification_log")
    .update({
      status: args.succeeded ? "sent" : "failed",
      attempts: args.attemptsUsed,
      ...(reservationToken !== null || !args.force
        ? {}
        : { resend_count: (args.existing?.resend_count ?? 0) + 1 }),
      ...(completeReservation ? { resend_reserved_at: null } : {}),
      provider_message_id: args.messageId,
      last_error: args.lastError,
      sent_at: args.succeeded ? args.finishedAt : null,
      updated_at: args.finishedAt,
    })
    .eq("dedupe_key", args.dedupeKey)
  const { error } = await (reservationToken !== null
    ? outcome.eq("resend_reserved_at", reservationToken)
    : outcome)
  if (error) {
    console.error("Failed to record email outcome", {
      error,
      context: { dedupeKey: args.dedupeKey, succeeded: args.succeeded },
    })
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
    kind: "welcome",
    dedupeKey: `welcome:${email}`,
  })
}

/**
 * Sends the consolidated payment receipt — the single email a buyer receives
 * for a purchase: order items, totals, and payment/deposit details in one.
 */
export async function sendPaymentConfirmation(
  email: string,
  data: PaymentConfirmationData,
  opts: SendOptions = {},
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
    kind: "payment_confirmation",
    dedupeKey: `payment_confirmation:${data.orderId}`,
    orderId: data.orderId,
    ...(opts.force ? { force: true } : {}),
    reservationToken: opts.reservationToken ?? null,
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
    kind: "shipping_update",
    dedupeKey: `shipping_update:${data.orderId}`,
    orderId: data.orderId,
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
    kind: "delivery_confirmation",
    dedupeKey: `delivery_confirmation:${data.orderId}`,
    orderId: data.orderId,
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
    kind: "order_cancelled",
    dedupeKey: `order_cancelled:${data.orderId}`,
    orderId: data.orderId,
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
    kind: "refund_confirmation",
    dedupeKey: `refund_confirmation:${data.orderId}`,
    orderId: data.orderId,
  })
}
