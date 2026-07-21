import { Header } from "@/app/(store)/_components/header"
import { Footer } from "@/app/(store)/_components/footer"
import { ActiveOrderDrawer } from "@/app/(store)/_components/active-order-drawer"
import { Toaster } from "@/app/(store)/_components/toaster"
import { BetaWarning } from "@/app/(store)/_components/beta-warning"
import { getActiveBags } from "@data/orders"
import { getSessionId } from "@lib/session"
import { getUser } from "@lib/auth"

export default async function StoreLayout({
  children,
}: {
  children: React.ReactNode
}) {
  const [user, sessionId] = await Promise.all([getUser(), getSessionId()])

  // Both bags (standard + preorder) so the drawer shows everything the shopper
  // has, each checked out independently.
  const bags = await getActiveBags(user?.id, sessionId ?? undefined)

  const itemCount = bags.reduce(
    (sum, bag) =>
      sum + bag.items.reduce((s, item) => s + (item.quantity ?? 1), 0),
    0,
  )

  return (
    <>
      <Header itemCount={itemCount} />
      <main className='flex-1'>{children}</main>
      <Footer />
      <ActiveOrderDrawer bags={bags} />
      <Toaster />
      <BetaWarning />
    </>
  )
}
