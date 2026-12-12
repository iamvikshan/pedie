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
  last_error?: string | null
  resend_reserved_at?: string | null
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
    select: (
      columns:
        | "id, status, resend_count, last_attempt_at"
        | "id, status, resend_count, last_attempt_at, last_error"
        | "id, status, resend_count, last_attempt_at, last_error, resend_reserved_at",
    ) => {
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
  readonly code:
    | "send_timeout"
    | "send_uncertain"
    | "record_outcome_failed"
    | "lease_lost"
  readonly attemptsUsed: number
  readonly definitiveRejection: boolean
  constructor(
    code:
      | "send_timeout"
      | "send_uncertain"
      | "record_outcome_failed"
      | "lease_lost",
    message: string,
    attemptsUsed = 0,
    options?: { definitiveRejection?: boolean },
  ) {
    super(message)
    this.name = "EmailSendUncertainError"
    this.code = code
    this.attemptsUsed = attemptsUsed
    this.definitiveRejection = options?.definitiveRejection ?? false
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
  throwOnFailure?: boolean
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

type ResendErrorLike = {
  name?: string | null
  message?: string | null
  statusCode?: number | null
}

const DEFINITIVE_RESEND_ERROR_NAMES = new Set([
  "validation_error",
  "missing_required_field",
  "invalid_attachment",
  "invalid_from_address",
  "invalid_idempotency_key",
  "invalid_idempotent_request",
  "invalid_access",
  "restricted_api_key",
  "not_found",
  "method_not_allowed",
])

export function isDefinitiveResendRejection(error: ResendErrorLike): boolean {
  if (typeof error.statusCode === "number") {
    return (
      error.statusCode >= 400 &&
      error.statusCode < 500 &&
      error.statusCode !== 408 &&
      error.statusCode !== 409 &&
      error.statusCode !== 429
    )
  }
  return Boolean(error.name && DEFINITIVE_RESEND_ERROR_NAMES.has(error.name))
}

type SendEmailFn = (
  payload: {
    from: string
    to: string
    subject: string
    react: React.ReactElement
  },
  options: { idempotencyKey: string },
) => Promise<{
  data: { id: string } | null
  error: ResendErrorLike | null
}>

type RetrySendDeps = {
  sendEmail?: SendEmailFn
  sleep?: (ms: number) => Promise<void>
  now?: () => number
}

async function attemptSendOnce(
  sendEmail: SendEmailFn,
  payload: Parameters<SendEmailFn>[0],
  idempotencyKey: string,
  remainingMs: number,
): Promise<{
  done: boolean
  messageId: string | null
  lastError: string | null
  definitiveRejection: boolean
}> {
  try {
    const { data, error } = await withSendTimeout(
      sendEmail(payload, { idempotencyKey }),
      remainingMs,
    )
    if (!error) {
      return {
        done: true,
        messageId: data?.id ?? null,
        lastError: null,
        definitiveRejection: false,
      }
    }
    const lastError = `${error.name ?? "ResendError"}: ${error.message ?? "Unknown error"}`
    const definitiveRejection = isDefinitiveResendRejection(error)
    return {
      done: definitiveRejection,
      messageId: null,
      lastError,
      definitiveRejection,
    }
  } catch (err) {
    if (err instanceof EmailSendUncertainError) throw err
    return {
      done: false,
      messageId: null,
      lastError: err instanceof Error ? err.message : String(err),
      definitiveRejection: false,
    }
  }
}

async function runCountedAttempt(
  sendEmail: SendEmailFn,
  payload: Parameters<SendEmailFn>[0],
  idempotencyKey: string,
  remainingMs: number,
  attemptsUsed: number,
) {
  try {
    return await attemptSendOnce(
      sendEmail,
      payload,
      idempotencyKey,
      remainingMs,
    )
  } catch (err) {
    if (err instanceof EmailSendUncertainError) {
      throw new EmailSendUncertainError(err.code, err.message, attemptsUsed)
    }
    throw err
  }
}

async function sleepBackoffIfBudgetRemains(
  attempt: number,
  remainingMs: number,
  sleep: (ms: number) => Promise<void>,
) {
  if (attempt >= MAX_EMAIL_ATTEMPTS) return
  const backoffMs = Math.min(300 * attempt, Math.max(0, remainingMs))
  if (backoffMs > 0) await sleep(backoffMs)
}

export async function retrySend(
  to: string,
  subject: string,
  react: React.ReactElement,
  idempotencyKey: string,
  deadlineMs = SEND_DEADLINE_MS,
  deps: RetrySendDeps = {},
): Promise<RetryResult> {
  const sendEmail: SendEmailFn =
    deps.sendEmail ??
    ((payload, options) => resend.emails.send(payload, options))
  const sleep =
    deps.sleep ?? (ms => new Promise(resolve => setTimeout(resolve, ms)))
  const now = deps.now ?? Date.now
  const startedAt = now()
  const payload = {
    from: `${config.siteName} <${RESEND_SENDER_EMAIL}>`,
    to,
    subject,
    react,
  }
  let lastError: string | null = null
  let messageId: string | null = null
  let attemptsUsed = 0
  let definitiveRejection = false
  let hadUncertainAttempt = false

  for (let attempt = 1; attempt <= MAX_EMAIL_ATTEMPTS; attempt++) {
    const remainingMs = deadlineMs - (now() - startedAt)
    if (remainingMs <= 0) {
      throw new EmailSendUncertainError(
        "send_timeout",
        "Email provider request exceeded send lease deadline",
        attemptsUsed,
      )
    }

    attemptsUsed = attempt
    const res = await runCountedAttempt(
      sendEmail,
      payload,
      idempotencyKey,
      remainingMs,
      attemptsUsed,
    )
    messageId = res.messageId
    lastError = res.lastError
    definitiveRejection = res.definitiveRejection
    if (res.lastError !== null && !res.definitiveRejection) {
      hadUncertainAttempt = true
    }
    if (res.done) break

    await sleepBackoffIfBudgetRemains(
      attempt,
      deadlineMs - (now() - startedAt),
      sleep,
    )
  }

  if (lastError !== null && (!definitiveRejection || hadUncertainAttempt)) {
    throw new EmailSendUncertainError("send_uncertain", lastError, attemptsUsed)
  }

  return { messageId, lastError, attemptsUsed }
}

async function runRetrySendWithUncertainty(
  args: SendArgs,
  idempotencyKey: string,
  sendDeps?: RetrySendDeps,
): Promise<{
  sendResult: RetryResult
  uncertainErr: EmailSendUncertainError | null
}> {
  try {
    const sendResult = await retrySend(
      args.to,
      args.subject,
      args.react,
      idempotencyKey,
      SEND_DEADLINE_MS,
      sendDeps,
    )
    return { sendResult, uncertainErr: null }
  } catch (err) {
    if (err instanceof EmailSendUncertainError) {
      return {
        sendResult: {
          messageId: null,
          lastError: err.message,
          attemptsUsed: err.attemptsUsed,
        },
        uncertainErr: err,
      }
    }
    throw err
  }
}

async function persistOutcomeSafely(
  admin: NotificationLogAdminClient | null,
  args: SendArgs,
  existing: NotificationLogRow,
  activeLeaseToken: string | null,
  sendResult: RetryResult,
  uncertainErr: EmailSendUncertainError | null,
): Promise<void> {
  try {
    await recordOutcome(admin, {
      dedupeKey: args.dedupeKey,
      succeeded: sendResult.lastError === null,
      uncertain: uncertainErr !== null,
      finishedAt: new Date().toISOString(),
      messageId: sendResult.messageId,
      lastError: sendResult.lastError,
      attemptsUsed: sendResult.attemptsUsed,
      existing,
      force: args.force ?? false,
      reservationToken: args.reservationToken ?? null,
      leaseToken: activeLeaseToken,
    })
  } catch (outcomeErr) {
    const outcomeMessage =
      outcomeErr instanceof Error ? outcomeErr.message : String(outcomeErr)
    const priorError = uncertainErr?.message ?? sendResult.lastError
    if (!priorError) {
      throw new EmailSendUncertainError(
        "record_outcome_failed",
        `Email sent (messageId=${sendResult.messageId ?? "unknown"}), but outcome write failed: ${outcomeMessage}`,
        sendResult.attemptsUsed,
      )
    }
    console.error("Email send and outcome persistence both failed", {
      priorError,
      outcomeError: outcomeMessage,
      context: { dedupeKey: args.dedupeKey, kind: args.kind },
    })
    throw new EmailSendUncertainError(
      "record_outcome_failed",
      `${priorError}; outcome write also failed: ${outcomeMessage}`,
      sendResult.attemptsUsed,
      { definitiveRejection: uncertainErr === null },
    )
  }
}

export async function dispatchAndRecordEmail(
  admin: NotificationLogAdminClient | null,
  args: SendArgs,
  existing: NotificationLogRow,
  activeLeaseToken: string | null,
  sendDeps?: RetrySendDeps,
): Promise<void> {
  if (args.force && !args.reservationToken && !activeLeaseToken) {
    throw new Error(
      "Forced email dispatch requires a reservation or lease token",
    )
  }
  const idempotencyKey = args.force
    ? `${args.dedupeKey}:${args.reservationToken ?? activeLeaseToken}`
    : args.dedupeKey
  const { sendResult, uncertainErr } = await runRetrySendWithUncertainty(
    args,
    idempotencyKey,
    sendDeps,
  )

  await persistOutcomeSafely(
    admin,
    args,
    existing,
    activeLeaseToken,
    sendResult,
    uncertainErr,
  )

  if (uncertainErr) throw uncertainErr

  if (sendResult.lastError !== null) {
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
    if (args.kind === "payment_confirmation" || args.throwOnFailure) {
      throw new Error(sendResult.lastError)
    }
  }
}

async function sendProjectEmail(args: SendArgs): Promise<void> {
  if (!isEmailConfigured() || !RESEND_SENDER_EMAIL) {
    console.warn(
      `Email not configured. Skipping "${args.subject}" (dedupe_key=${args.dedupeKey}).`,
    )
    if (args.kind === "payment_confirmation")
      throw new Error("Receipt email is not configured")
    if (args.throwOnFailure) throw new Error("Email is not configured")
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
            .select(
              "id, status, resend_count, last_attempt_at, last_error, resend_reserved_at",
            )
            .eq("dedupe_key", dedupeKey)
            .maybeSingle()
        : createAdminClient()
            .from("notification_log")
            .select(
              "id, status, resend_count, last_attempt_at, last_error, resend_reserved_at",
            )
            .eq("dedupe_key", dedupeKey)
            .maybeSingle(),
    ).pipe(Effect.catchTag("NotFoundError", () => Effect.succeed(null))),
  )
}

const PRE_DISPATCH_MARKER = "Email dispatch in progress"
const DEFINITIVE_REJECTION_PREFIX = "definitive_rejection: "

function isUncertainResendBlocked(existing: NotificationLogRow): boolean {
  const hasUncertainError =
    typeof existing?.last_error === "string" &&
    existing.last_error.length > 0 &&
    !existing.last_error.startsWith(DEFINITIVE_REJECTION_PREFIX)
  if (!hasUncertainError) return false
  if (existing.status === "pending") return true
  return existing.status === "sent" && Boolean(existing.resend_reserved_at)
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
  if (isUncertainResendBlocked(existing)) {
    throw new ConflictError({
      message:
        "Previous receipt delivery status is uncertain; cannot resend until reconciled.",
    })
  }
  const claimedAt = new Date().toISOString()
  const claimPatch =
    existing?.status === "sent"
      ? { last_error: PRE_DISPATCH_MARKER, updated_at: claimedAt }
      : {
          status: "pending" as const,
          last_error: PRE_DISPATCH_MARKER,
          updated_at: claimedAt,
        }
  try {
    const claimedRows = await Effect.runPromise(
      queryEffect(
        "notification_log",
        admin
          ? (args.leaseToken
              ? admin
                  .from("notification_log")
                  .update(claimPatch)
                  .eq("dedupe_key", args.dedupeKey)
                  .eq("resend_reserved_at", args.reservationToken)
                  .eq("lease_token", args.leaseToken)
              : admin
                  .from("notification_log")
                  .update(claimPatch)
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
                  .update(claimPatch)
                  .eq("dedupe_key", args.dedupeKey)
                  .eq("resend_reserved_at", args.reservationToken)
                  .eq("lease_token", args.leaseToken)
              : createAdminClient()
                  .from("notification_log")
                  .update(claimPatch)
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

async function claimViaNotificationRpc(
  admin: NotificationLogAdminClient | null,
  existing: NotificationLogRow,
  args: {
    dedupeKey: string
    kind: NotificationKind
    orderId: string
    to: string
    claimNotificationSend?: ClaimNotificationSendFn | undefined
  },
): Promise<{
  existing: NotificationLogRow
  claimed: boolean
  leaseToken: string | null
}> {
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
    return claimViaNotificationRpc(admin, existing, {
      dedupeKey: args.dedupeKey,
      kind: args.kind,
      orderId: args.orderId,
      to: args.to,
      claimNotificationSend: args.claimNotificationSend,
    })
  }

  const claimedAt = new Date().toISOString()
  const upsertValues = {
    dedupe_key: args.dedupeKey,
    kind: args.kind,
    order_id: args.orderId,
    recipient: args.to,
    status:
      existing?.status === "sent" ? ("sent" as const) : ("pending" as const),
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

function buildOutcomeStatusPatch(args: {
  succeeded: boolean
  uncertain: boolean
  finishedAt: string
  messageId: string | null
  preserveSent: boolean
}): Partial<Database["public"]["Tables"]["notification_log"]["Update"]> {
  if (args.preserveSent) return {}
  const status = args.succeeded ? "sent" : args.uncertain ? "pending" : "failed"
  return {
    status,
    provider_message_id: args.messageId,
    sent_at: args.succeeded ? args.finishedAt : null,
  }
}

function formatOutcomeLastError(
  lastError: string | null,
  succeeded: boolean,
  uncertain: boolean,
): string | null {
  if (lastError === null || succeeded || uncertain) return lastError
  return lastError.startsWith(DEFINITIVE_REJECTION_PREFIX)
    ? lastError
    : `${DEFINITIVE_REJECTION_PREFIX}${lastError}`
}

function buildOutcomeUpdateValues(args: {
  succeeded: boolean
  uncertain?: boolean | undefined
  finishedAt: string
  messageId: string | null
  lastError: string | null
  attemptsUsed: number
  existing: NotificationLogRow
  force: boolean
  reservationToken: string | null
  leaseToken?: string | null | undefined
}): Database["public"]["Tables"]["notification_log"]["Update"] {
  const uncertain = args.uncertain === true
  const preserveSent =
    !args.succeeded && args.force && args.existing?.status === "sent"
  const hasReservation = args.reservationToken !== null
  const clearLease = !uncertain && (Boolean(args.leaseToken) || hasReservation)
  const resendPatch =
    hasReservation || !args.force
      ? {}
      : { resend_count: (args.existing?.resend_count ?? 0) + 1 }
  const reservationPatch =
    args.succeeded && hasReservation ? { resend_reserved_at: null } : {}
  const leasePatch = clearLease
    ? { send_lease_expires_at: null, lease_token: null }
    : {}

  return {
    ...buildOutcomeStatusPatch({
      succeeded: args.succeeded,
      uncertain,
      finishedAt: args.finishedAt,
      messageId: args.messageId,
      preserveSent,
    }),
    attempts: args.attemptsUsed,
    ...resendPatch,
    ...reservationPatch,
    ...leasePatch,
    last_error: formatOutcomeLastError(
      args.lastError,
      args.succeeded,
      uncertain,
    ),
    updated_at: args.finishedAt,
  }
}

export async function recordOutcome(
  admin: NotificationLogAdminClient | null,
  args: {
    dedupeKey: string
    succeeded: boolean
    uncertain?: boolean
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

export async function sendLatePaymentRefundAlert(args: {
  to: string
  orderId: string
  attemptId: string | null
  gatewayTxId: string
}): Promise<void> {
  await sendProjectEmail({
    to: args.to,
    subject: `Late payment refund required: order ${args.orderId}`,
    react: React.createElement(
      "div",
      null,
      `Late payment quarantined for refund. Order: ${args.orderId}, Attempt: ${args.attemptId ?? "unknown"}, Gateway Ref: ${args.gatewayTxId}.`,
    ),
    kind: "refund_confirmation",
    dedupeKey: `late_payment_refund_alert:${args.attemptId ?? args.orderId}`,
    orderId: args.orderId,
    throwOnFailure: true,
  })
}
