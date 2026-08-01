import { getUser } from "@lib/auth"
import {
  getOrderCallerKey,
  ownsOrder,
  type OrderCaller,
} from "@/lib/helpers/orderOwnership"
import { getSessionId } from "@lib/session"

export { getOrderCallerKey, ownsOrder, type OrderCaller }

export async function resolveOrderCaller(): Promise<OrderCaller> {
  const [user, sessionId] = await Promise.all([getUser(), getSessionId()])
  return { userId: user?.id ?? null, sessionId }
}
