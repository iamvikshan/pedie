import { Header } from "@/app/(store)/_components/header"
import { Footer } from "@/app/(store)/_components/footer"
import { ActiveOrderDrawer } from "@/app/(store)/_components/active-order-drawer"
import type {
  ActiveOrderItemRow,
  ActiveOrderTotals,
} from "@/app/(store)/_components/active-order-drawer"
import { Toaster } from "@/app/(store)/_components/toaster"
import { BetaWarning } from "@/app/(store)/_components/beta-warning"
import { getActiveOrderBySessionId, getActiveOrderByUserId } from "@data/orders"
import { getSessionId } from "@lib/session"
import { getUser } from "@lib/auth"

const DEFAULT_ITEMS: ActiveOrderItemRow[] = []
const DEFAULT_TOTALS: ActiveOrderTotals = {
  subtotal: null,
  deposit_amount: null,
  shipping_cost: null,
  balance_due: null,
  order_id: null,
  user_id: null,
  discount_total: null,
  sid: null,
}

export default async function StoreLayout({
  children,
}: {
  children: React.ReactNode
}) {
  const [user, sessionId] = await Promise.all([getUser(), getSessionId()])

  let activeOrder = null
  if (user) {
    activeOrder = await getActiveOrderByUserId(user.id)
  } else if (sessionId) {
    activeOrder = await getActiveOrderBySessionId(sessionId)
  }

  const itemCount =
    activeOrder?.items.reduce((sum, item) => sum + (item.quantity ?? 1), 0) ?? 0

  let initialItems: ActiveOrderItemRow[] = DEFAULT_ITEMS
  let initialTotals: ActiveOrderTotals = DEFAULT_TOTALS
  if (activeOrder !== null) {
    initialItems = activeOrder.items
    initialTotals = activeOrder.totals
  }

  return (
    <>
      <Header itemCount={itemCount} />
      <main className='flex-1'>{children}</main>
      <Footer />
      <ActiveOrderDrawer
        initialItems={initialItems}
        initialTotals={initialTotals}
      />
      <Toaster />
      <BetaWarning />
    </>
  )
}
