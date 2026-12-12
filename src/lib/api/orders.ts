import type { z } from "@schemas/supazod"
import type { postalAddressSchema } from "@schemas/checkout"
import { api } from "./client"

type ApiActionResponse =
  | { success: true }
  | { success: false; error: string; retryAfterSeconds?: number }
type HttpResponseLike = Pick<Response, "ok" | "status" | "json">

let bagMutationQueue: Promise<unknown> = Promise.resolve()
const draftPatchQueues = new Map<string, Promise<unknown>>()

function enqueueBagMutation<T>(fn: () => Promise<T>): Promise<T> {
  const next = bagMutationQueue.then(fn, fn)
  bagMutationQueue = next.catch(() => undefined)
  return next
}

function enqueueDraftPatch<T>(key: string, fn: () => Promise<T>): Promise<T> {
  const prev = draftPatchQueues.get(key) ?? Promise.resolve()
  const next = prev.then(fn, fn)
  const settled = next.catch(() => undefined)
  draftPatchQueues.set(key, settled)
  void settled.finally(() => {
    if (draftPatchQueues.get(key) === settled) {
      draftPatchQueues.delete(key)
    }
  })
  return next
}

async function parseActionResult(
  call: Promise<HttpResponseLike>,
  fallbackError: string,
): Promise<ApiActionResponse> {
  try {
    const res = await call
    if (res.ok) return { success: true }
    const body = (await res.json()) as {
      error?: string
      retryAfterSeconds?: number
    } | null
    return {
      success: false,
      error: body?.error ?? fallbackError,
      ...(typeof body?.retryAfterSeconds === "number"
        ? { retryAfterSeconds: body.retryAfterSeconds }
        : {}),
    }
  } catch (error) {
    console.error({
      error,
      context: { function: "parseActionResult", fallbackError },
    })
    return { success: false, error: fallbackError }
  }
}

export function addOrderItem(
  offerId: string,
  quantity = 1,
): Promise<ApiActionResponse> {
  return enqueueBagMutation(() =>
    parseActionResult(
      api.api.orders.items.$post({ json: { offer_id: offerId, quantity } }),
      "Failed to add item to bag.",
    ),
  )
}

export function removeOrderItem(
  orderItemId: string,
): Promise<ApiActionResponse> {
  return enqueueBagMutation(() =>
    parseActionResult(
      api.api.orders.items[":id"].$delete({ param: { id: orderItemId } }),
      "Failed to remove item from bag.",
    ),
  )
}

export function updateDraftContact(
  orderId: string,
  contactEmail: string,
  contactPhone: string,
): Promise<ApiActionResponse> {
  return enqueueDraftPatch(`contact:${orderId}`, () =>
    parseActionResult(
      api.api.orders[":id"].contact.$patch({
        param: { id: orderId },
        json: { contact_email: contactEmail, contact_phone: contactPhone },
      }),
      "Failed to update contact details.",
    ),
  )
}

export function updateDraftShipping(
  orderId: string,
  shippingAddress: z.infer<typeof postalAddressSchema>,
): Promise<ApiActionResponse> {
  return enqueueDraftPatch(`shipping:${orderId}`, () =>
    parseActionResult(
      api.api.orders[":id"].shipping.$patch({
        param: { id: orderId },
        json: shippingAddress,
      }),
      "Failed to update shipping address.",
    ),
  )
}

export function applyCoupon(
  orderId: string,
  code: string | null,
): Promise<ApiActionResponse> {
  return parseActionResult(
    api.api.orders[":id"].coupon.$post({
      param: { id: orderId },
      json: { code },
    }),
    "Unable to apply coupon. Please try again.",
  )
}

export async function submitOrder(
  orderId: string,
): Promise<
  { success: true; orderId: string } | { success: false; error: string }
> {
  try {
    const res: HttpResponseLike = await api.api.orders[":id"].submit.$post({
      param: { id: orderId },
    })
    const body = (await res.json()) as {
      orderId?: string
      error?: string
    } | null
    if (res.ok && body?.orderId) {
      return { success: true, orderId: body.orderId }
    }
    return {
      success: false,
      error: body?.error ?? "Failed to submit order.",
    }
  } catch (error) {
    console.error({
      error,
      context: { function: "submitOrder", orderId },
    })
    return { success: false, error: "An unexpected error occurred." }
  }
}

export function cancelOrder(orderId: string): Promise<ApiActionResponse> {
  return parseActionResult(
    api.api.orders[":id"].cancel.$post({ param: { id: orderId } }),
    "Failed to cancel order.",
  )
}

export function claimGuestOrders(): Promise<ApiActionResponse> {
  return parseActionResult(
    api.api.orders.claim.$post(),
    "Failed to link your orders.",
  )
}

export function resendPaymentReceipt(
  orderId: string,
): Promise<ApiActionResponse & { retryAfterSeconds?: number }> {
  return parseActionResult(
    api.api.orders[":id"].receipt.resend.$post({ param: { id: orderId } }),
    "Failed to resend receipt.",
  )
}
