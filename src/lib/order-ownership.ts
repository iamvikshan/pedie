import type { PublicOrdersRow } from "@schemas/supazod"

export type OrderCaller = Readonly<{
  userId: string | null
  sessionId: string | null
}>

type OrderOwner = Pick<PublicOrdersRow, "user_id" | "sid">

export function ownsOrder(order: OrderOwner, caller: OrderCaller): boolean {
  return (
    (caller.userId != null && order.user_id === caller.userId) ||
    (caller.sessionId != null && order.sid === caller.sessionId)
  )
}

export function getOrderCallerKey(caller: OrderCaller): string | null {
  return caller.userId ?? caller.sessionId
}

const UUID_RE = /^[\da-f]{8}-[\da-f]{4}-[\da-f]{4}-[\da-f]{4}-[\da-f]{12}$/i

export function getOrderOwnerFilter(caller: OrderCaller): string | null {
  const filters = [
    caller.userId && UUID_RE.test(caller.userId)
      ? `user_id.eq.${caller.userId}`
      : null,
    caller.sessionId && UUID_RE.test(caller.sessionId)
      ? `sid.eq.${caller.sessionId}`
      : null,
  ].filter((filter): filter is string => filter != null)

  return filters.length > 0 ? filters.join(",") : null
}
