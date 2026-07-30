import { Header } from "@/app/(store)/_components/header"
import { Footer } from "@/app/(store)/_components/footer"
import { BagDrawer } from "@/app/(store)/_components/bag-drawer"
import { BagContentsSync } from "@/app/(store)/_components/bag-contents-sync"
import { StoreToastProvider } from "@/app/(store)/_components/toast-provider"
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

  // Which offers are already in a bag (+ their order_item_id), so the PDP CTA
  // can render "Remove" instead of a dead second "Add to Bag".
  const offerToItem: Record<string, string> = {}
  for (const bag of bags) {
    for (const item of bag.items) {
      if (item.offer_id && item.order_item_id) {
        offerToItem[item.offer_id] = item.order_item_id
      }
    }
  }

  return (
    <StoreToastProvider>
      <Header itemCount={itemCount} />
      <main className='flex-1'>{children}</main>
      <Footer />
      <BagDrawer bags={bags} />
      <BagContentsSync contents={JSON.stringify(offerToItem)} />
      <BetaWarning />
    </StoreToastProvider>
  )
}
