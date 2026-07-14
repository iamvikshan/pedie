import postgres from "postgres"
import { type Page, type BrowserContext } from "@playwright/test"

const DATABASE_URL =
  process.env.E2E_DATABASE_URL ??
  "postgresql://postgres:postgres@127.0.0.1:54322/postgres"

const sql = postgres(DATABASE_URL)

type OrderRow = { id: string }

export const OFFER_IDS = {
  iphone15ProMax256: "4a20bf61-0704-4c91-b607-c6930947a083",
} as const

export const TEST_PRODUCTS = {
  iphone15ProMax: "iphone-15-pro-max-256gb-black-titanium",
} as const

export async function seedTestOrder(params?: {
  offerId?: string
  quantity?: number
}): Promise<{ orderId: string; sessionId: string }> {
  const sessionId = crypto.randomUUID()
  const offerId = params?.offerId ?? OFFER_IDS.iphone15ProMax256
  const quantity = params?.quantity ?? 1

  const rows = await sql<
    OrderRow[]
  >` INSERT INTO public.orders (sid, status, contact_email, contact_phone)
    VALUES (${sessionId}, 'draft', 'test@example.com', '+254700000000')
    RETURNING id`

  const order = rows[0] as OrderRow

  await sql` INSERT INTO public.order_items (order_id, offer_id, quantity, unit_price, line_total)
    SELECT ${order.id}, ${offerId}, ${quantity}, o.checkout_price, o.checkout_price * ${quantity}
    FROM public.offers o
    WHERE o.id = ${offerId}`

  return { orderId: order.id, sessionId }
}

export async function cleanupTestOrder(orderId: string) {
  await sql`DELETE FROM public.order_items WHERE order_id = ${orderId}`
  await sql`DELETE FROM public.orders WHERE id = ${orderId}`
}

export async function setSessionCookie(
  context: BrowserContext,
  sessionId: string,
) {
  await context.addCookies([
    {
      name: "store_session",
      value: sessionId,
      domain: "localhost",
      path: "/",
    },
  ])
}

export async function disableAnimations(page: Page) {
  await page.addStyleTag({
    content: `
      *, *::before, *::after {
        animation-duration: 0s !important;
        animation-delay: 0s !important;
        transition-duration: 0s !important;
        transition-delay: 0s !important;
      }
    `,
  })
}

export async function mockMpesaCallback(
  page: Page,
  orderId: string,
  amount: number,
) {
  const payload = {
    Body: {
      stkCallback: {
        MerchantRequestID: `mock-merchant-${Date.now()}`,
        CheckoutRequestID: `mock-checkout-${Date.now()}`,
        ResultCode: 0,
        ResultDesc: "The service request is processed successfully.",
        CallbackMetadata: {
          Item: [
            { Name: "Amount", Value: amount },
            { Name: "MpesaReceiptNumber", Value: `MOCK${Date.now()}` },
            { Name: "PhoneNumber", Value: 254700000000 },
          ],
        },
      },
    },
  }

  return page.request.post(
    "http://localhost:3000/api/payments/mpesa/callback",
    { data: payload },
  )
}

process.on("beforeExit", () => {
  void sql.end()
})
