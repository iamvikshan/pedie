import { AUTH_DISABLED, SITE_URL } from "@/config"
import { buildGuestAccountAction } from "@lib/email/account-action"
import {
  type PaymentAccountAction,
  type PaymentConfirmationData,
  type SendOptions,
  sendPaymentConfirmation,
} from "@lib/email/send"
import { Effect, rpcEffect } from "@lib/effect"
import { createAdminClient } from "@lib/supabase/admin"
import { formatUserName } from "@utils/user"
import type { PublicOrdersRow, PublicVwOrderItemsRow } from "@schemas/supazod"

type PaymentEmailOrder = Pick<
  PublicOrdersRow,
  "id" | "user_id" | "contact_email" | "amount_due_now"
>

type PaymentDetails = {
  method: "mpesa" | "paypal"
  receiptNumber?: string | null | undefined
}

async function getGuestAccountAction(
  email: string,
  orderId: string,
): Promise<PaymentAccountAction | undefined> {
  const supabase = createAdminClient()
  return Effect.runPromise(
    rpcEffect(async () => {
      const { data, error } = await supabase.rpc("email_has_account", {
        p_email: email,
      })
      if (error) throw error
      return data
    }, "email_has_account").pipe(
      Effect.map(hasAccount =>
        buildGuestAccountAction(SITE_URL, hasAccount, email, orderId),
      ),
      Effect.tapError(err =>
        Effect.sync(() => {
          console.error("Failed to resolve guest account state", {
            error: { code: err.code, message: err.message },
            context: { function: "getGuestAccountAction", orderId },
          })
        }),
      ),
      Effect.orElseSucceed(() => undefined),
    ),
  )
}

/**
 * Dispatches the single consolidated purchase receipt. The order items and
 * totals are read from the fat-DB receipt views here (rather than threaded
 * through every payment route), so the email always carries the full details.
 */
export async function sendOrderPaymentConfirmation(
  order: PaymentEmailOrder,
  details: PaymentDetails,
  opts: SendOptions = {},
): Promise<void> {
  const supabase = createAdminClient()

  const [receiptRes, itemsRes] = await Promise.all([
    supabase
      .from("vw_order_receipts")
      .select("*")
      .eq("id", order.id)
      .maybeSingle(),
    supabase.from("vw_order_items").select("*").eq("order_id", order.id),
  ])

  const receipt = receiptRes.data
  if (receiptRes.error || !receipt) {
    console.error("Failed to load receipt for payment confirmation", {
      error: receiptRes.error,
      context: { function: "sendOrderPaymentConfirmation", orderId: order.id },
    })
    throw receiptRes.error ?? new Error("Receipt not found")
  }
  const items = mapReceiptItems(order.id, itemsRes)

  const receiptBase = {
    orderId: order.id,
    orderNumber: receipt.order_number ?? order.id,
    items,
    subtotal: receipt.subtotal ?? 0,
    shipping: receipt.shipping_cost ?? 0,
    total: receipt.total_due ?? 0,
    amountPaid: order.amount_due_now,
    balanceDue: receipt.balance_due ?? 0,
    isPreorder: receipt.bag_type === "preorder",
    paymentMethod: details.method,
    receiptNumber: details.receiptNumber ?? null,
  } satisfies Omit<PaymentConfirmationData, "userName" | "accountAction">

  if (order.user_id) {
    await sendAuthenticatedPayment(order, supabase, receiptBase, opts)
    return
  }

  await sendGuestPayment(order, receiptBase, opts, receipt.customer_first_name)
}

async function sendAuthenticatedPayment(
  order: PaymentEmailOrder,
  supabase: ReturnType<typeof createAdminClient>,
  receiptBase: Omit<PaymentConfirmationData, "userName" | "accountAction">,
  opts: SendOptions,
) {
  const userId = order.user_id
  if (!userId) return

  const { data, error } = await supabase.auth.admin.getUserById(userId)
  if (error || !data.user.email) {
    console.error("Failed to resolve payment confirmation recipient", {
      error,
      context: {
        function: "sendOrderPaymentConfirmation",
        orderId: order.id,
        userId,
      },
    })
    throw error ?? new Error("Receipt recipient unavailable")
  }

  const metadata = data.user.user_metadata
  await sendPaymentConfirmation(
    data.user.email,
    {
      userName: formatUserName(
        typeof metadata.first_name === "string"
          ? metadata.first_name
          : undefined,
        typeof metadata.last_name === "string" ? metadata.last_name : undefined,
        typeof metadata.full_name === "string" ? metadata.full_name : undefined,
      ),
      ...receiptBase,
    },
    opts,
  )
}

async function sendGuestPayment(
  order: PaymentEmailOrder,
  receiptBase: Omit<PaymentConfirmationData, "userName" | "accountAction">,
  opts: SendOptions,
  guestName: string | null,
) {
  if (!order.contact_email) {
    console.error("Guest payment confirmation has no recipient", {
      context: { function: "sendOrderPaymentConfirmation", orderId: order.id },
    })
    throw new Error("Receipt recipient unavailable")
  }

  const accountAction = AUTH_DISABLED
    ? undefined
    : await getGuestAccountAction(order.contact_email, order.id)

  await sendPaymentConfirmation(
    order.contact_email,
    {
      userName: guestName?.trim() ? guestName : "there",
      ...receiptBase,
      ...(accountAction ? { accountAction } : {}),
    },
    opts,
  )
}

function mapReceiptItems(
  orderId: string,
  itemsRes: {
    data: Array<
      Pick<
        PublicVwOrderItemsRow,
        "product_name" | "order_quantity" | "total_price"
      >
    > | null
    error: unknown
  },
) {
  if (itemsRes.error || !itemsRes.data?.length) {
    const err = itemsRes.error ?? new Error("Receipt items missing")
    console.error("Failed to load receipt items for payment confirmation", {
      error: err,
      context: {
        function: "sendOrderPaymentConfirmation",
        orderId,
        itemCount: itemsRes.data?.length ?? 0,
      },
    })
    throw err
  }
  return itemsRes.data.map(item => ({
    name: item.product_name ?? "",
    quantity: item.order_quantity ?? 1,
    total: item.total_price ?? 0,
  }))
}
