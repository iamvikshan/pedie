import postgres from "postgres"
import type { Page } from "@playwright/test"

const sql = postgres("postgresql://postgres:postgres@127.0.0.1:54322/postgres")

type InsertedOrder = { id: string }

export const OFFER_IDS = {
  iphone15ProMax256: "4a20bf61-0704-4c91-b607-c6930947a083",
} as const

export async function seedTestOrder(): Promise<{
  sessionId: string
  orderId: string
}> {
  const sessionId = crypto.randomUUID()

  const rows = await sql`
    INSERT INTO public.orders (sid, status, subtotal_amount, total_amount)
    VALUES (${sessionId}, 'draft', 103499, 103499)
    RETURNING id
  `
  const order = rows[0] as InsertedOrder

  await sql`
    INSERT INTO public.order_items (order_id, offer_id, quantity)
    VALUES (${order.id}, ${OFFER_IDS.iphone15ProMax256}, 1)
  `

  return { sessionId, orderId: order.id }
}

export async function setSessionCookie(page: Page, sessionId: string) {
  const url = new URL(page.url())
  await page.context().addCookies([
    {
      name: "store_session",
      value: sessionId,
      domain: url.hostname,
      path: "/",
      httpOnly: true,
      sameSite: "Lax" as const,
    },
  ])
}
