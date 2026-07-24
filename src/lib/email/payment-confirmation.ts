import { SITE_URL } from "@/config"
import { buildGuestAccountAction } from "@lib/email/account-action"
import {
  sendPaymentConfirmation,
  type PaymentAccountAction,
} from "@lib/email/send"
import { createAdminClient } from "@lib/supabase/admin"
import { formatUserName } from "@lib/utils/user"
import type { PublicOrdersRow } from "@schemas/supazod"

type PaymentEmailOrder = Pick<
  PublicOrdersRow,
  "id" | "user_id" | "contact_email" | "amount_due_now"
> & {
  bag_type?: PublicOrdersRow["bag_type"] | null
  balance_due?: PublicOrdersRow["balance_due"] | null
  total_amount?: PublicOrdersRow["total_amount"] | null
}

type PaymentDetails = {
  method: "mpesa" | "paypal"
  receiptNumber: string
}

async function getGuestAccountAction(
  email: string,
  orderId: string,
): Promise<PaymentAccountAction | undefined> {
  const supabase = createAdminClient()
  const { data: hasAccount, error } = await supabase.rpc("email_has_account", {
    p_email: email,
  })

  if (error) {
    console.error("Failed to resolve guest account state", {
      error: { code: error.code, message: error.message },
      context: { function: "getGuestAccountAction", orderId },
    })
    return undefined
  }

  return buildGuestAccountAction(SITE_URL, hasAccount, email, orderId)
}

export async function sendOrderPaymentConfirmation(
  order: PaymentEmailOrder,
  details: PaymentDetails,
): Promise<void> {
  const supabase = createAdminClient()
  const isPreorder = order.bag_type === "preorder"

  if (order.user_id) {
    const { data, error } = await supabase.auth.admin.getUserById(order.user_id)
    if (error || !data.user.email) {
      console.error("Failed to resolve payment confirmation recipient", {
        error,
        context: {
          function: "sendOrderPaymentConfirmation",
          orderId: order.id,
          userId: order.user_id,
        },
      })
      return
    }

    const metadata = data.user.user_metadata
    await sendPaymentConfirmation(data.user.email, {
      userName: formatUserName(
        typeof metadata.first_name === "string"
          ? metadata.first_name
          : undefined,
        typeof metadata.last_name === "string" ? metadata.last_name : undefined,
        typeof metadata.full_name === "string" ? metadata.full_name : undefined,
      ),
      orderId: order.id,
      amount: order.amount_due_now,
      totalAmount: order.total_amount ?? order.amount_due_now,
      balanceDue: order.balance_due ?? 0,
      isPreorder,
      paymentMethod: details.method,
      receiptNumber: details.receiptNumber,
    })
    return
  }

  if (!order.contact_email) {
    console.error("Guest payment confirmation has no recipient", {
      context: {
        function: "sendOrderPaymentConfirmation",
        orderId: order.id,
      },
    })
    return
  }

  const accountAction = await getGuestAccountAction(
    order.contact_email,
    order.id,
  )
  await sendPaymentConfirmation(order.contact_email, {
    userName: "there",
    orderId: order.id,
    amount: order.amount_due_now,
    totalAmount: order.total_amount ?? order.amount_due_now,
    balanceDue: order.balance_due ?? 0,
    isPreorder,
    paymentMethod: details.method,
    receiptNumber: details.receiptNumber,
    ...(accountAction ? { accountAction } : {}),
  })
}
