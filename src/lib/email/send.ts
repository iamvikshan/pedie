import { config } from "@/config"
import { DeliveryConfirmationEmail } from "@/emails/DeliveryConfirmationEmail"
import { OrderCancelledEmail } from "@/emails/OrderCancelledEmail"
import { PaymentConfirmationEmail } from "@/emails/PaymentConfirmationEmail"
import { RefundConfirmationEmail } from "@/emails/RefundConfirmationEmail"
import { ShippingUpdateEmail } from "@/emails/ShippingUpdateEmail"
import { WelcomeEmail } from "@/emails/WelcomeEmail"
import {
  ConflictError,
  Effect,
  queryEffect,
  validatedRpcEffect,
} from "@lib/effect"
import { isEmailConfigured, resend } from "@lib/email/client"
import { createAdminClient } from "@lib/supabase/admin"
import { publicClaimNotificationSendReturnsSchema } from "@schemas/supazod"
import type { Database } from "@app-types/supabase"
import React from "react"

type NotificationKind = Database["public"]["Enums"]["notification_kind"]

type NotificationLogRow = {
  id: string
  status: string
  resend_count: number
  last_attempt_at: string | null
} | null

type NotificationLogUpdateLeaf = PromiseLike<{ error: unknown }> & {
  select(
    columns: "id",
  ): PromiseLike<{ data: { id: string }[] | null; error: unknown }>
}

type NotificationLogUpdateStep2 = NotificationLogUpdateLeaf & {
  eq(
    column: "dedupe_key" | "resend_reserved_at" | "lease_token",
    value: string,
  ): NotificationLogUpdateLeaf
}

type NotificationLogUpdateStep1 = NotificationLogUpdateLeaf & {
  eq(
    column: "dedupe_key" | "resend_reserved_at" | "lease_token",
    value: string,
  ): NotificationLogUpdateStep2
}

type NotificationLogUpdate = NotificationLogUpdateLeaf & {
  eq(
    column: "dedupe_key" | "resend_reserved_at" | "lease_token",
    value: string,
  ): NotificationLogUpdateStep1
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
          error: { code: string; message: string } | null
        }>
      }
    }
    upsert: (
      values: Database["public"]["Tables"]["notification_log"]["Insert"],
      options?: { onConflict?: string },
    ) => PromiseLike<{
      data?: unknown
      error: { code: string; message: string } | null
    }>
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
  receiptNumber?: string | null | undefined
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
export type SendOptions = {
  force?: boolean
  reservationToken?: string | null
  leaseToken?: string | null
}

export const RESEND_SENDER_EMAIL = config.resendSenderEmail

const MAX_EMAIL_ATTEMPTS = 3
const SEND_DEADLINE_MS = 25_000
const NOTIFICATION_LEASE_SECONDS = 120
const RECORD_OUTCOME_BACKOFF_MS = [100, 250]

export class EmailSendUncertainError extends Error {
  readonly code: "send_timeout" | "record_outcome_failed" | "lease_lost"
  constructor(
    code: "send_timeout" | "record_outcome_failed" | "lease_lost",
    message: string,
  ) {
    super(message)
    this.name = "EmailSendUncertainError"
    this.code = code
  }
}

type SendArgs = {
  to: string
  subject: string
  react: React.ReactElement
  kind: NotificationKind
  dedupeKey: string
  orderId?: string | null
  force?: boolean
  reservationToken?: string | null
  leaseToken?: string | null
}

type RetryResult = {
  messageId: string | null
  lastError: string | null
  attemptsUsed: number
}

async function withSendTimeout<T>(
  promise: Promise<T>,
  timeoutMs: number,
): Promise<T> {
  if (timeoutMs <= 0) {
    throw new EmailSendUncertainError(
      "send_timeout",
      "Email provider request exceeded send lease deadline",
    )
  }
  let timer: ReturnType<typeof setTimeout> | undefined
  const timeoutPromise = new Promise<never>((_resolve, reject) => {
    timer = setTimeout(() => {
      reject(
        new EmailSendUncertainError(
          "send_timeout",
          "Email provider request timed out",
        ),
      )
    }, timeoutMs)
  })
  try {
    return await Promise.race([promise, timeoutPromise])
  } finally {
    if (timer !== undefined) clearTimeout(timer)
  }
}

async function retrySend(
  to: string,
  subject: string,
  react: React.ReactElement,
  idempotencyKey: string,
  deadlineMs = SEND_DEADLINE_MS,
): Promise<RetryResult> {
  const startedAt = Date.now()
  let lastError: string | null = null
  let messageId: string | null = null
  let attemptsUsed = 0
  for (let attempt = 1; attempt <= MAX_EMAIL_ATTEMPTS; attempt++) {
    attemptsUsed = attempt
    const remainingMs = deadlineMs - (Date.now() - startedAt)
    const { data, error } = await withSendTimeout(
      resend.emails.send(
        {
          from: `${config.siteName} <${RESEND_SENDER_EMAIL}>`,
          to,
          subject,
          react,
        },
        { idempotencyKey },
      ),
      remainingMs,
    )
    if (!error) {
      messageId = data.id
      lastError = null
      break
    }
    lastError = `${error.name}: ${error.message}`
    if (attempt < MAX_EMAIL_ATTEMPTS) {
      const backoffMs = Math.min(
        300 * attempt,
        Math.max(0, deadlineMs - (Date.now() - startedAt)),
      )
      if (backoffMs > 0) {
        await new Promise(resolve => setTimeout(resolve, backoffMs))
      }
    }
  }
  return { messageId, lastError, attemptsUsed }
}

async function dispatchAndRecordEmail(
  admin: NotificationLogAdminClient | null,
  args: SendArgs,
  existing: NotificationLogRow,
  activeLeaseToken: string | null,
): Promise<void> {
  const idempotencyKey = args.force
    ? `${args.dedupeKey}:${Date.now()}`
    : args.dedupeKey
  let sendResult: RetryResult
  let uncertainErr: EmailSendUncertainError | null = null
  try {
    sendResult = await retrySend(
      args.to,
      args.subject,
      args.react,
      idempotencyKey,
    )
  } catch (err) {
    if (err instanceof EmailSendUncertainError) {
      uncertainErr = err
      sendResult = {
        messageId: null,
        lastError: err.message,
        attemptsUsed: MAX_EMAIL_ATTEMPTS,
      }
    } else {
      throw err
    }
  }

  const succeeded = sendResult.lastError === null
  await recordOutcome(admin, {
    dedupeKey: args.dedupeKey,
    succeeded,
    finishedAt: new Date().toISOString(),
    messageId: sendResult.messageId,
    lastError: sendResult.lastError,
    attemptsUsed: sendResult.attemptsUsed,
    existing,
    force: args.force ?? false,
    reservationToken: args.reservationToken ?? null,
    leaseToken: activeLeaseToken,
  })

  if (uncertainErr) throw uncertainErr

  if (!succeeded) {
    console.error("Email dispatch failed after retries", {
      error: sendResult.lastError,
      context: {
        subject: args.subject,
        kind: args.kind,
        dedupeKey: args.dedupeKey,
        orderId: args.orderId ?? null,
        attempts: sendResult.attemptsUsed,
      },
    })
    if (args.kind === "payment_confirmation")
      throw new Error(sendResult.lastError ?? "Email dispatch failed")
  }
}

async function sendProjectEmail(args: SendArgs): Promise<void> {
  if (!isEmailConfigured() || !RESEND_SENDER_EMAIL) {
    console.warn(
      `Email not configured. Skipping "${args.subject}" (dedupe_key=${args.dedupeKey}).`,
    )
    if (args.kind === "payment_confirmation")
      throw new Error("Receipt email is not configured")
    return
  }

  const reservationToken = args.reservationToken ?? null
  const force = args.force ?? false
  const {
    existing,
    claimed,
    leaseToken: activeLeaseToken,
  } = await claimPendingSlot(null, {
    dedupeKey: args.dedupeKey,
    kind: args.kind,
    orderId: args.orderId ?? null,
    to: args.to,
    force,
    resendReserved: reservationToken !== null,
    reservationToken,
    leaseToken: args.leaseToken ?? null,
  })

  if (reservationToken !== null && !claimed) {
    throw new ConflictError({
      message: "Receipt resend reservation is no longer active.",
    })
  }

  // Already sent (non-forced automatic path): return cleanly.
  if (!claimed || (existing?.status === "sent" && !force)) return

  await dispatchAndRecordEmail(null, args, existing, activeLeaseToken)
}

type ClaimNotificationSendFn = (args: {
  dedupeKey: string
  kind: NotificationKind
  orderId: string
  recipient: string
  leaseSeconds: number
}) => Promise<{ claimed: boolean; lease_token: string | null }>

function defaultClaimNotificationSend(
  args: Parameters<ClaimNotificationSendFn>[0],
): ReturnType<ClaimNotificationSendFn> {
  return Effect.runPromise(
    validatedRpcEffect(
      async () => {
        const { data, error } = await createAdminClient().rpc(
          "claim_notification_send",
          {
            p_dedupe_key: args.dedupeKey,
            p_kind: args.kind,
            p_order_id: args.orderId,
            p_recipient: args.recipient,
            p_lease_seconds: args.leaseSeconds,
          },
        )
        if (error) throw error
        return data
      },
      "claim_notification_send",
      publicClaimNotificationSendReturnsSchema,
      "claim_notification_send",
    ).pipe(
      Effect.map(rows => rows[0] ?? { claimed: false, lease_token: null }),
    ),
  )
}

function readNotificationLogRow(
  admin: NotificationLogAdminClient | null,
  dedupeKey: string,
): Promise<NotificationLogRow> {
  return Effect.runPromise(
    queryEffect(
      "notification_log",
      admin
        ? admin
            .from("notification_log")
            .select("id, status, resend_count, last_attempt_at")
            .eq("dedupe_key", dedupeKey)
            .maybeSingle()
        : createAdminClient()
            .from("notification_log")
            .select("id, status, resend_count, last_attempt_at")
            .eq("dedupe_key", dedupeKey)
            .maybeSingle(),
    ).pipe(Effect.catchTag("NotFoundError", () => Effect.succeed(null))),
  )
}

async function claimReservedResendSlot(
  admin: NotificationLogAdminClient | null,
  existing: NotificationLogRow,
  args: {
    dedupeKey: string
    kind: NotificationKind
    reservationToken: string
    leaseToken?: string | null | undefined
  },
): Promise<{
  existing: NotificationLogRow
  claimed: boolean
  leaseToken: string | null
}> {
  const claimedAt = new Date().toISOString()
  try {
    const claimedRows = await Effect.runPromise(
      queryEffect(
        "notification_log",
        admin
          ? (args.leaseToken
              ? admin
                  .from("notification_log")
                  .update({ status: "pending", updated_at: claimedAt })
                  .eq("dedupe_key", args.dedupeKey)
                  .eq("resend_reserved_at", args.reservationToken)
                  .eq("lease_token", args.leaseToken)
              : admin
                  .from("notification_log")
                  .update({ status: "pending", updated_at: claimedAt })
                  .eq("dedupe_key", args.dedupeKey)
                  .eq("resend_reserved_at", args.reservationToken)
            )
              .select("id")
              .then(res => ({
                data: res.data,
                error: res.error as { code: string; message: string } | null,
              }))
          : (args.leaseToken
              ? createAdminClient()
                  .from("notification_log")
                  .update({ status: "pending", updated_at: claimedAt })
                  .eq("dedupe_key", args.dedupeKey)
                  .eq("resend_reserved_at", args.reservationToken)
                  .eq("lease_token", args.leaseToken)
              : createAdminClient()
                  .from("notification_log")
                  .update({ status: "pending", updated_at: claimedAt })
                  .eq("dedupe_key", args.dedupeKey)
                  .eq("resend_reserved_at", args.reservationToken)
            )
              .select("id")
              .then(res => ({
                data: res.data,
                error: res.error as { code: string; message: string } | null,
              })),
      ),
    )
    return {
      existing,
      claimed: claimedRows.length > 0,
      leaseToken: args.leaseToken ?? null,
    }
  } catch (error) {
    console.error("Failed to claim email slot", {
      error,
      context: { dedupeKey: args.dedupeKey, kind: args.kind },
    })
    const message =
      error instanceof Error ? error.message : "Unknown database error"
    throw new Error(`Failed to claim email slot: ${message}`)
  }
}

export async function claimPendingSlot(
  admin: NotificationLogAdminClient | null,
  args: {
    dedupeKey: string
    kind: NotificationKind
    orderId: string | null
    to: string
    force: boolean
    resendReserved: boolean
    reservationToken?: string | null
    leaseToken?: string | null
    claimNotificationSend?: ClaimNotificationSendFn
  },
): Promise<{
  existing: NotificationLogRow
  claimed: boolean
  leaseToken: string | null
}> {
  const existing = await readNotificationLogRow(admin, args.dedupeKey)

  if (existing?.status === "sent" && !args.force) {
    return { existing, claimed: false, leaseToken: null }
  }

  if (args.reservationToken) {
    return claimReservedResendSlot(admin, existing, {
      dedupeKey: args.dedupeKey,
      kind: args.kind,
      reservationToken: args.reservationToken,
      leaseToken: args.leaseToken,
    })
  }

  if (!args.force && args.orderId) {
    const claimRpc = args.claimNotificationSend ?? defaultClaimNotificationSend
    const claimResult = await claimRpc({
      dedupeKey: args.dedupeKey,
      kind: args.kind,
      orderId: args.orderId,
      recipient: args.to,
      leaseSeconds: NOTIFICATION_LEASE_SECONDS,
    })
    if (claimResult.claimed && claimResult.lease_token) {
      return {
        existing,
        claimed: true,
        leaseToken: claimResult.lease_token,
      }
    }
    const latest = await readNotificationLogRow(admin, args.dedupeKey)
    if (latest?.status === "sent") {
      return { existing: latest, claimed: false, leaseToken: null }
    }
    throw new Error(`Notification send lease declined for ${args.dedupeKey}`)
  }

  const claimedAt = new Date().toISOString()
  const upsertValues = {
    dedupe_key: args.dedupeKey,
    kind: args.kind,
    order_id: args.orderId,
    recipient: args.to,
    status: "pending" as const,
    ...(args.resendReserved ? {} : { last_attempt_at: claimedAt }),
    updated_at: claimedAt,
  }
  await Effect.runPromise(
    queryEffect(
      "notification_log",
      admin
        ? admin
            .from("notification_log")
            .upsert(upsertValues, { onConflict: "dedupe_key" })
            .then(res => ({ data: true, error: res.error }))
        : createAdminClient()
            .from("notification_log")
            .upsert(upsertValues, { onConflict: "dedupe_key" })
            .then(res => ({ data: true, error: res.error })),
    ),
  )

  return { existing, claimed: true, leaseToken: args.leaseToken ?? null }
}

function buildOutcomeUpdateValues(args: {
  succeeded: boolean
  finishedAt: string
  messageId: string | null
  lastError: string | null
  attemptsUsed: number
  existing: NotificationLogRow
  force: boolean
  reservationToken: string | null
  leaseToken?: string | null | undefined
}): Database["public"]["Tables"]["notification_log"]["Update"] {
  const reservationToken = args.reservationToken
  const completeReservation = args.succeeded && reservationToken !== null
  const clearLease = Boolean(args.leaseToken) || reservationToken !== null
  return {
    status: args.succeeded ? "sent" : "failed",
    attempts: args.attemptsUsed,
    ...(reservationToken !== null || !args.force
      ? {}
      : { resend_count: (args.existing?.resend_count ?? 0) + 1 }),
    ...(completeReservation ? { resend_reserved_at: null } : {}),
    ...(clearLease ? { send_lease_expires_at: null, lease_token: null } : {}),
    provider_message_id: args.messageId,
    last_error: args.lastError,
    sent_at: args.succeeded ? args.finishedAt : null,
    updated_at: args.finishedAt,
  }
}

export async function recordOutcome(
  admin: NotificationLogAdminClient | null,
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
    leaseToken?: string | null
    sleep?: (ms: number) => Promise<void>
  },
) {
  const sleep =
    args.sleep ?? (ms => new Promise(resolve => setTimeout(resolve, ms)))
  const reservationToken = args.reservationToken
  const leaseToken = args.leaseToken ?? null
  const values = buildOutcomeUpdateValues(args)

  const runUpdate = () =>
    Effect.runPromise(
      queryEffect(
        "notification_log",
        admin
          ? (() => {
              const base = admin
                .from("notification_log")
                .update(values)
                .eq("dedupe_key", args.dedupeKey)
              const withRes =
                reservationToken !== null
                  ? base.eq("resend_reserved_at", reservationToken)
                  : base
              const withLease =
                leaseToken !== null
                  ? withRes.eq("lease_token", leaseToken)
                  : withRes
              return withLease.select("id").then(res => ({
                data: res.data,
                error: res.error as { code: string; message: string } | null,
              }))
            })()
          : (() => {
              const base = createAdminClient()
                .from("notification_log")
                .update(values)
                .eq("dedupe_key", args.dedupeKey)
              const withRes =
                reservationToken !== null
                  ? base.eq("resend_reserved_at", reservationToken)
                  : base
              const withLease =
                leaseToken !== null
                  ? withRes.eq("lease_token", leaseToken)
                  : withRes
              return withLease.select("id").then(res => ({
                data: res.data,
                error: res.error as { code: string; message: string } | null,
              }))
            })(),
      ),
    )

  let rows: { id: string }[] | null = null
  let lastDbError: unknown = null
  for (let i = 0; i <= RECORD_OUTCOME_BACKOFF_MS.length; i++) {
    try {
      rows = await runUpdate()
      lastDbError = null
      break
    } catch (error) {
      lastDbError = error
      console.warn("[EMAIL] Retrying notification_log outcome write", {
        error,
        context: { dedupeKey: args.dedupeKey, attempt: i + 1 },
      })
      const delay = RECORD_OUTCOME_BACKOFF_MS[i]
      if (delay !== undefined) {
        await sleep(delay)
      }
    }
  }

  if (lastDbError) {
    console.error("Failed to record email outcome", {
      error: lastDbError,
      context: { dedupeKey: args.dedupeKey, succeeded: args.succeeded },
    })
    throw new EmailSendUncertainError(
      "record_outcome_failed",
      `Failed to record email outcome for ${args.dedupeKey}`,
    )
  }

  if (
    (leaseToken !== null || reservationToken !== null) &&
    (!rows || rows.length === 0)
  ) {
    console.error("Notification lease lost before outcome could be recorded", {
      context: { dedupeKey: args.dedupeKey, succeeded: args.succeeded },
    })
    throw new EmailSendUncertainError(
      "lease_lost",
      `lease_lost: notification lease lost for ${args.dedupeKey}`,
    )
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
      receiptNumber: data.receiptNumber ?? null,
      ...(data.accountAction ? { accountAction: data.accountAction } : {}),
    }),
    kind: "payment_confirmation",
    dedupeKey: `payment_confirmation:${data.orderId}`,
    orderId: data.orderId,
    ...(opts.force ? { force: true } : {}),
    reservationToken: opts.reservationToken ?? null,
    leaseToken: opts.leaseToken ?? null,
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
